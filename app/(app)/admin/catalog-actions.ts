"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { categoryForKind, CATEGORIES, type PriceMode } from "@/lib/catalog-meta";
import { createClient } from "@/lib/supabase/server";
import { money, sizeTier } from "@/lib/validation";

// Admin only (checked here and by the database rules). Each action returns to
// the tab it came from with a "saved" or "error" message.
function back(tab: string, message: string, ok = false, anchor = ""): never {
  const safeTab = CATEGORIES.some((c) => c.tab === tab) ? tab : "sizes";
  redirect(`/admin/prices?tab=${safeTab}&${ok ? "saved" : "error"}=${encodeURIComponent(message)}${anchor}`);
}

const label = (min: number, max: number, what: string) =>
  z
    .string()
    .trim()
    .min(min, `${what} needs at least ${min} characters`)
    .max(max, `${what} can be at most ${max} characters`)
    .refine((v) => /^[\p{L}\d .,'()&\/+:-]*$/u.test(v), `${what}: use letters, numbers and basic punctuation only`);

const optionalText = (max: number, what: string) =>
  z
    .string()
    .trim()
    .max(max, `${what} can be at most ${max} characters`)
    .refine((v) => /^[\p{L}\d .,'()&\/+:-]*$/u.test(v), `${what}: use letters, numbers and basic punctuation only`)
    .transform((v) => (v === "" ? null : v));

const statusField = z.enum(["on", "off"]).transform((v) => v === "on");

// ---------- Vehicle types and sizes ----------

const vehicleTypeSchema = z
  .object({
    name: label(2, 40, "Vehicle type name"),
    category: z.enum(["car", "motorcycle"], { message: "Choose car or motorcycle" }),
    sizeTier: z.union([sizeTier, z.literal("")]),
    examples: optionalText(80, "Examples"),
    isActive: statusField,
  })
  .refine((v) => v.category === "motorcycle" || v.sizeTier !== "", { message: "Choose the size for a car type", path: ["sizeTier"] });

export async function saveVehicleType(formData: FormData) {
  await requireAdmin();
  const idRaw = String(formData.get("id") ?? "");
  const parsed = vehicleTypeSchema.safeParse({
    name: formData.get("name") ?? "",
    category: formData.get("category"),
    sizeTier: formData.get("sizeTier") ?? "",
    examples: formData.get("examples") ?? "",
    isActive: formData.get("isActive") ?? "on",
  });
  if (!parsed.success) back("sizes", parsed.error.issues[0].message);
  const v = parsed.data;
  const row = {
    name: v.name,
    category: v.category,
    size_tier: v.category === "motorcycle" ? null : v.sizeTier,
    examples: v.examples,
    is_active: v.isActive,
  };

  const supabase = await createClient();
  if (idRaw) {
    const id = Number(idRaw);
    if (!Number.isInteger(id) || id <= 0) back("sizes", "Unknown vehicle type.");
    const { error } = await supabase.from("vehicle_types").update(row).eq("id", id);
    if (error) back("sizes", error.code === "23505" ? "Another vehicle type already has that name." : "Couldn't save the vehicle type.");
    revalidatePath("/admin/prices");
    back("sizes", `${v.name} saved.`, true);
  }

  const { data: last } = await supabase.from("vehicle_types").select("sort_order").order("sort_order", { ascending: false }).limit(1).maybeSingle();
  const { error } = await supabase.from("vehicle_types").insert({ ...row, sort_order: (last?.sort_order ?? 0) + 1 });
  if (error) back("sizes", error.code === "23505" ? "A vehicle type with that name already exists." : "Couldn't add the vehicle type.");
  revalidatePath("/admin/prices");
  back(
    "sizes",
    v.category === "car"
      ? `${v.name} added. Set its prices in Base wash and Add-ons.`
      : `${v.name} added. Set its prices in Motorcycle.`,
    true,
  );
}

// ---------- Services ----------

export async function saveService(formData: FormData) {
  await requireAdmin();
  const idRaw = String(formData.get("id") ?? "");
  const tab = String(formData.get("tab") ?? "");
  const base = z
    .object({
      name: label(2, 60, "Service name"),
      includes: optionalText(160, "What's included"),
      isActive: statusField,
    })
    .safeParse({ name: formData.get("name") ?? "", includes: formData.get("includes") ?? "", isActive: formData.get("isActive") ?? "on" });
  if (!base.success) back(tab, base.error.issues[0].message);

  const supabase = await createClient();
  if (idRaw) {
    const id = Number(idRaw);
    if (!Number.isInteger(id) || id <= 0) back(tab, "Unknown service.");
    const { error } = await supabase
      .from("services")
      .update({ name: base.data.name, includes: base.data.includes, is_active: base.data.isActive })
      .eq("id", id);
    if (error) back(tab, error.code === "23505" ? "Another service already has that name." : "Couldn't save the service.");
    revalidatePath("/admin/prices");
    back(tab, `${base.data.name} saved.`, true, `#service-${id}`);
  }

  // New service: its category comes from the tab, and its pricing must suit it.
  const category = CATEGORIES.find((c) => c.tab === tab && c.kind);
  if (!category?.kind || !category.modes) back("sizes", "Unknown category.");
  const mode = String(formData.get("priceMode") ?? category.modes[0]) as PriceMode;
  if (!category.modes.includes(mode)) back(tab, "Choose how this service is priced.");

  const { data: last } = await supabase.from("services").select("sort_order").order("sort_order", { ascending: false }).limit(1).maybeSingle();
  const { data: created, error } = await supabase
    .from("services")
    .insert({ name: base.data.name, includes: base.data.includes, kind: category.kind, price_mode: mode, sort_order: (last?.sort_order ?? 0) + 1 })
    .select("id")
    .single();
  if (error || !created) back(tab, error?.code === "23505" ? "A service with that name already exists." : "Couldn't add the service.");
  revalidatePath("/admin/prices");
  back(tab, `${base.data.name} added. Now enter its prices below.`, true, `#service-${created.id}`);
}

// Prices of one service. Each box is a vehicle type, a size, or the single
// price. An empty box means the service isn't offered for that vehicle.
export async function saveServicePrices(formData: FormData) {
  await requireAdmin();
  const serviceId = Number(formData.get("serviceId"));
  if (!Number.isInteger(serviceId) || serviceId <= 0) back("sizes", "Unknown service.");

  const supabase = await createClient();
  const { data: service } = await supabase.from("services").select("id, name, kind, price_mode").eq("id", serviceId).maybeSingle();
  if (!service) back("sizes", "Unknown service.");
  const tab = categoryForKind(service.kind).tab;

  const { data: existing } = await supabase.from("service_prices").select("id, vehicle_type_id, size_tier, price").eq("service_id", serviceId);
  const rows = existing ?? [];
  const inserts: { service_id: number; vehicle_type_id: number | null; size_tier: string | null; price: number }[] = [];
  const updates: { id: number; price: number }[] = [];
  const deletes: number[] = [];

  for (const [key, raw] of formData.entries()) {
    if (!key.startsWith("price:")) continue;
    const target = key.slice(6);
    let vehicleTypeId: number | null = null;
    let tier: string | null = null;
    if (target.startsWith("type-")) {
      if (service.price_mode !== "per_type") continue;
      vehicleTypeId = Number(target.slice(5));
      if (!Number.isInteger(vehicleTypeId) || vehicleTypeId <= 0) continue;
    } else if (target.startsWith("tier-")) {
      if (service.price_mode !== "per_tier") continue;
      const t = sizeTier.safeParse(target.slice(5));
      if (!t.success) continue;
      tier = t.data;
    } else if (target !== "single" || (service.price_mode !== "flat" && service.price_mode !== "minimum")) {
      continue;
    }

    const value = String(raw).trim();
    const current = rows.find((r) => r.vehicle_type_id === vehicleTypeId && r.size_tier === tier);
    if (value === "") {
      if (current) deletes.push(current.id);
      continue;
    }
    const price = money.safeParse(value);
    if (!price.success) back(tab, `${service.name}: ${price.error.issues[0].message}`, false, `#service-${serviceId}`);
    if (price.data <= 0) back(tab, `${service.name}: a price must be above zero, or leave the box empty.`, false, `#service-${serviceId}`);
    if (!current) inserts.push({ service_id: serviceId, vehicle_type_id: vehicleTypeId, size_tier: tier, price: price.data });
    else if (Number(current.price) !== price.data) updates.push({ id: current.id, price: price.data });
  }

  for (const u of updates) {
    const { error } = await supabase.from("service_prices").update({ price: u.price }).eq("id", u.id);
    if (error) back(tab, "Couldn't save the prices.", false, `#service-${serviceId}`);
  }
  if (inserts.length) {
    const { error } = await supabase.from("service_prices").insert(inserts);
    if (error) back(tab, "Couldn't save the prices.", false, `#service-${serviceId}`);
  }
  if (deletes.length) {
    const { error } = await supabase.from("service_prices").delete().in("id", deletes);
    if (error) back(tab, "Couldn't save the prices.", false, `#service-${serviceId}`);
  }
  revalidatePath("/admin/prices");
  back(tab, `${service.name} prices saved. Past sales keep their old prices.`, true, `#service-${serviceId}`);
}
