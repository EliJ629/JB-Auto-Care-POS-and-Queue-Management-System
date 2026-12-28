"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { accountSchema, fieldErrors, priceSchema, sizeTier, staffSchema, strongPassword, uuidSchema, type ActionResult } from "@/lib/validation";

function back(path: string, message: string, ok = false): never {
  redirect(`${path}?${ok ? "saved" : "error"}=${encodeURIComponent(message)}`);
}

// ---------- Prices ----------

export async function updatePrice(formData: FormData) {
  await requireAdmin();
  const parsed = priceSchema.safeParse({ priceId: formData.get("priceId"), price: formData.get("price") });
  if (!parsed.success) back("/admin/prices", parsed.error.issues[0].message);

  const supabase = await createClient();
  const { error } = await supabase.from("service_prices").update({ price: parsed.data.price }).eq("id", parsed.data.priceId);
  if (error) back("/admin/prices", "Couldn't save the price.");
  revalidatePath("/admin/prices");
  back("/admin/prices", "Price saved. Past sales keep their old price.", true);
}

export async function updateVehicleTier(formData: FormData) {
  await requireAdmin();
  const parsed = z
    .object({ vehicleTypeId: z.coerce.number().int().positive(), tier: z.union([sizeTier, z.literal("")]) })
    .safeParse({ vehicleTypeId: formData.get("vehicleTypeId"), tier: formData.get("tier") });
  if (!parsed.success) back("/admin/prices", "Invalid size tier.");

  const supabase = await createClient();
  const { error } = await supabase
    .from("vehicle_types")
    .update({ size_tier: parsed.data.tier || null })
    .eq("id", parsed.data.vehicleTypeId);
  if (error) back("/admin/prices", "Couldn't save the size tier.");
  revalidatePath("/admin/prices");
  back("/admin/prices", "Size tier saved.", true);
}

// ---------- Washers ----------

export async function addStaff(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = staffSchema.safeParse({
    fullName: formData.get("fullName"),
    phone: formData.get("phone") ?? "",
    commissionRate: formData.get("commissionRate") ?? "",
  });
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.from("staff").insert({
    full_name: parsed.data.fullName,
    phone: parsed.data.phone,
    commission_rate: parsed.data.commissionRate,
  });
  if (error) return { ok: false, message: "Couldn't add the washer." };
  revalidatePath("/admin/staff");
  return { ok: true, message: `${parsed.data.fullName} added.` };
}

export async function updateStaff(formData: FormData) {
  await requireAdmin();
  const id = uuidSchema.safeParse(formData.get("id"));
  const parsed = staffSchema.safeParse({
    fullName: formData.get("fullName"),
    phone: formData.get("phone") ?? "",
    commissionRate: formData.get("commissionRate") ?? "",
  });
  if (!id.success) back("/admin/staff", "Unknown washer.");
  if (!parsed.success) back("/admin/staff", parsed.error.issues[0].message);

  const supabase = await createClient();
  const { error } = await supabase
    .from("staff")
    .update({
      full_name: parsed.data.fullName,
      phone: parsed.data.phone,
      commission_rate: parsed.data.commissionRate,
      is_active: formData.get("isActive") === "on",
    })
    .eq("id", id.data);
  if (error) back("/admin/staff", "Couldn't save the washer.");
  revalidatePath("/admin/staff");
  back("/admin/staff", "Washer saved.", true);
}

// ---------- Accounts (needs the server-only secret key) ----------

export async function createAccount(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = accountSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    role: formData.get("role"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email: parsed.data.email,
    password: parsed.data.password,
    email_confirm: true,
  });
  if (error || !data.user) {
    return { ok: false, message: error?.message.includes("already") ? "That email already has an account." : "Couldn't create the account." };
  }

  const { error: profileError } = await admin
    .from("profiles")
    .insert({ id: data.user.id, full_name: parsed.data.fullName, role: parsed.data.role });
  if (profileError) {
    await admin.auth.admin.deleteUser(data.user.id);
    return { ok: false, message: "Couldn't create the account profile." };
  }

  revalidatePath("/admin/accounts");
  return { ok: true, message: `Account created for ${parsed.data.fullName}.` };
}

export async function resetPassword(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const id = uuidSchema.safeParse(formData.get("id"));
  const password = strongPassword.safeParse(formData.get("password"));
  if (!id.success) return { ok: false, message: "Unknown account." };
  if (!password.success) return { ok: false, message: password.error.issues[0].message };

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(id.data, { password: password.data });
  if (error) return { ok: false, message: "Couldn't reset the password." };
  return { ok: true, message: "Password reset. Give the new password to the user in person." };
}

export async function setAccountStatus(formData: FormData) {
  const me = await requireAdmin();
  const id = uuidSchema.safeParse(formData.get("id"));
  const role = z.enum(["manager", "admin"]).safeParse(formData.get("role"));
  if (!id.success || !role.success) back("/admin/accounts", "Invalid account.");
  const isActive = formData.get("isActive") === "on";
  if (id.data === me.id && (!isActive || role.data !== "admin")) {
    back("/admin/accounts", "You can't turn off or demote your own admin account.");
  }

  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ role: role.data, is_active: isActive }).eq("id", id.data);
  if (error) back("/admin/accounts", "Couldn't save the account.");
  // A turned-off account is refused on its next request: every page checks
  // is_active, and the database rules ignore inactive accounts.
  revalidatePath("/admin/accounts");
  back("/admin/accounts", "Account saved.", true);
}
