"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { loadCatalog } from "@/lib/catalog";
import { plateProblem, plateSpellings, type VehicleCategory } from "@/lib/plates";
import { manilaToday } from "@/lib/format";
import { busyWasherIds, washersOnDuty } from "@/lib/jobs";
import { listPrice, type SizeTier } from "@/lib/pricing";
import { createClient } from "@/lib/supabase/server";
import { fieldErrors, newJobSchema, plateNumber, type ActionResult } from "@/lib/validation";

export interface PlateMatch {
  // Set when this car is already in the Queue or On-going.
  openJob: { jobNo: number; status: "queued" | "ongoing" } | null;
  customerName: string;
  contactNumber: string | null;
  vehicleTypeId: number;
  model: string | null;
  visits: number;
  lastVisit: string | null;
}

// Looks up a returning customer by plate number.
// Finds a car by its plate however it was saved ("ABC 1234", "ABC1234",
// "ABC-1234"). Saved plates are tidied to "ABC 1234" when a job is created.
async function findVehicle<T>(supabase: Awaited<ReturnType<typeof createClient>>, plate: string, columns: string) {
  const { data } = await supabase.from("vehicles").select(columns).in("plate_number", plateSpellings(plate)).limit(1);
  return ((data as unknown as T[] | null) ?? [])[0] ?? null;
}

export async function lookupPlate(plate: string): Promise<PlateMatch | null> {
  await getCurrentUser();
  const parsed = plateNumber.safeParse(plate);
  if (!parsed.success) return null;

  const supabase = await createClient();
  const vehicle = await findVehicle<{
    id: string;
    model: string | null;
    vehicle_type_id: number;
    customer: { full_name: string; contact_number: string | null } | null;
  }>(supabase, parsed.data, "id, model, vehicle_type_id, customer:customers(full_name, contact_number)");
  if (!vehicle) return null;

  const [{ data: visits, count }, { data: open }] = await Promise.all([
    supabase
      .from("jobs")
      .select("done_at", { count: "exact" })
      .eq("vehicle_id", vehicle.id)
      .eq("status", "done")
      .order("done_at", { ascending: false })
      .limit(1),
    supabase
      .from("jobs")
      .select("job_no, status")
      .eq("vehicle_id", vehicle.id)
      .in("status", ["queued", "ongoing"])
      .limit(1)
      .maybeSingle(),
  ]);

  const customer = vehicle.customer as unknown as { full_name: string; contact_number: string | null } | null;
  return {
    openJob: open ? { jobNo: open.job_no, status: open.status as "queued" | "ongoing" } : null,
    customerName: customer?.full_name ?? "",
    contactNumber: customer?.contact_number ?? null,
    vehicleTypeId: vehicle.vehicle_type_id,
    model: vehicle.model,
    visits: count ?? 0,
    lastVisit: visits?.[0]?.done_at ?? null,
  };
}

export async function createJob(input: unknown): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user.shiftId) {
    return { ok: false, message: "You have no open shift. Sign out and sign in again." };
  }

  const parsed = newJobSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Check the highlighted fields.", errors: fieldErrors(parsed.error) };
  }
  const job = parsed.data;
  const supabase = await createClient();

  // Prices always come from the database. The browser only says which
  // services were picked and what was charged for each.
  const catalog = await loadCatalog(supabase);
  const type = catalog.vehicleTypes.find((t) => t.id === job.vehicleTypeId);
  if (!type) return { ok: false, errors: { vehicleTypeId: "Choose a vehicle type" } };
  // The plate must have the format of the chosen vehicle type (car or motorcycle).
  const plateIssue = plateProblem(job.plate, type.category as VehicleCategory);
  if (plateIssue) return { ok: false, errors: { plate: plateIssue } };
  const tier = (job.sizeTier ?? type.size_tier) as SizeTier | null;

  const seen = new Set<number>();
  const items: { service_id: number | null; description: string; list_price: number; charged_price: number; is_custom: boolean }[] = [];
  for (const line of job.lines) {
    if (seen.has(line.serviceId)) continue;
    seen.add(line.serviceId);
    const service = catalog.services.find((s) => s.id === line.serviceId);
    const list = listPrice(catalog, line.serviceId, type.id, tier);
    if (!service || list === null) {
      return { ok: false, errors: { lines: "One of the services isn't offered for this vehicle. Reload and try again." } };
    }
    if (service.price_mode === "minimum" && line.price < list) {
      return { ok: false, errors: { lines: `${service.name} can't be less than ${list}.` } };
    }
    items.push({ service_id: service.id, description: service.name, list_price: list, charged_price: line.price, is_custom: false });
  }
  for (const custom of job.customLines) {
    items.push({ service_id: null, description: custom.description, list_price: custom.price, charged_price: custom.price, is_custom: true });
  }
  const servicesSum = Math.round(items.reduce((sum, i) => sum + i.charged_price, 0) * 100) / 100;
  // The counter can set a different total (for example a rounded or agreed
  // price). The difference is saved as an adjustment so reports stay exact.
  const total = job.totalAmount;
  const adjustment = Math.round((total - servicesSum) * 100) / 100;

  // Every washer picked must be active and on duty today.
  const [onDuty, busy] = await Promise.all([washersOnDuty(supabase, manilaToday()), busyWasherIds(supabase)]);
  const offDuty = job.staffIds.filter((id) => !onDuty.some((w) => w.id === id));
  if (offDuty.length > 0) {
    return { ok: false, errors: { staffIds: "One of the washers isn't on duty today. Reload and pick again." } };
  }
  // A washer still working on another car can only take this one in the Queue.
  const busyNames = onDuty.filter((w) => job.staffIds.includes(w.id) && busy.has(w.id)).map((w) => w.full_name);
  if (job.action === "start" && busyNames.length > 0) {
    return {
      ok: false,
      errors: { staffIds: `${busyNames.join(", ")} ${busyNames.length > 1 ? "are" : "is"} still busy on another car. Use Queue instead.` },
    };
  }

  // Returning customer: reuse the vehicle and update details. New plate: create both.
  const existing = await findVehicle<{ id: string; customer_id: string; plate_number: string }>(
    supabase,
    job.plate,
    "id, customer_id, plate_number",
  );

  // A car can't be on the board twice. Checked before anything is changed.
  if (existing) {
    const { count: openCount } = await supabase
      .from("jobs")
      .select("id", { count: "exact", head: true })
      .eq("vehicle_id", existing.id)
      .in("status", ["queued", "ongoing"]);
    if ((openCount ?? 0) > 0) {
      return { ok: false, errors: { plate: "This car is already in the Queue or On-going. Finish or cancel that job first." } };
    }
  }

  let customerId: string;
  let vehicleId: string;
  if (existing) {
    customerId = existing.customer_id;
    vehicleId = existing.id;
    await supabase
      .from("customers")
      .update({ full_name: job.customerName, contact_number: job.contactNumber })
      .eq("id", customerId);
    await supabase
      .from("vehicles")
      .update({ vehicle_type_id: type.id, model: job.model, plate_number: job.plate })
      .eq("id", vehicleId);
  } else {
    const { data: customer, error: customerError } = await supabase
      .from("customers")
      .insert({ full_name: job.customerName, contact_number: job.contactNumber })
      .select("id")
      .single();
    if (customerError || !customer) return { ok: false, message: "Couldn't save the customer. Try again." };
    customerId = customer.id;

    const { data: vehicle, error: vehicleError } = await supabase
      .from("vehicles")
      .insert({ customer_id: customerId, plate_number: job.plate, vehicle_type_id: type.id, model: job.model })
      .select("id")
      .single();
    if (vehicleError || !vehicle) return { ok: false, message: "Couldn't save the vehicle. Try again." };
    vehicleId = vehicle.id;
  }

  const now = new Date().toISOString();
  const { data: created, error: jobError } = await supabase
    .from("jobs")
    .insert({
      customer_id: customerId,
      vehicle_id: vehicleId,
      vehicle_type_id: type.id,
      size_tier: tier,
      staff_id: job.staffIds[0],
      status: job.action === "start" ? "ongoing" : "queued",
      total,
      adjustment,
      created_by: user.id,
      shift_id: user.shiftId,
      queued_at: now,
      started_at: job.action === "start" ? now : null,
    })
    .select("id")
    .single();
  if (jobError?.code === "23505") {
    // The database refuses a second open job for the same car, even if two
    // tablets press the button at the same moment.
    return { ok: false, errors: { plate: "This car is already in the Queue or On-going. Finish or cancel that job first." } };
  }
  if (jobError || !created) return { ok: false, message: "Couldn't save the job. Try again." };

  const [{ error: itemsError }, { error: staffError }] = await Promise.all([
    supabase.from("job_items").insert(items.map((i) => ({ ...i, job_id: created.id }))),
    supabase.from("job_staff").insert(job.staffIds.map((staff_id) => ({ job_id: created.id, staff_id }))),
  ]);
  if (itemsError || staffError) {
    await supabase.rpc("cancel_job", { p_job_id: created.id, p_reason: "Saving the job details failed" });
    return { ok: false, message: "Couldn't save the job details. Try again." };
  }

  revalidatePath("/home");
  return { ok: true };
}
