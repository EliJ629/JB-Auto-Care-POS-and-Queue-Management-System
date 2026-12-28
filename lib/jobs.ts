import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface JobRow {
  id: string;
  job_no: number;
  status: "queued" | "ongoing" | "done" | "cancelled" | "void";
  total: number;
  payment_method: "cash" | "gcash" | null;
  queued_at: string | null;
  started_at: string | null;
  done_at: string | null;
  created_at: string;
  staff_id: string;
  void_reason: string | null;
  cancel_reason: string | null;
  vehicle: { plate_number: string; model: string | null } | null;
  customer: { full_name: string; contact_number: string | null } | null;
  staff: { full_name: string } | null;
  washers: { staff: { id: string; full_name: string } | null }[];
  adjustment: number;
  vehicle_type: { name: string } | null;
  items: { description: string; charged_price: number }[];
}

// One select for every list of jobs, so the screens share the same shape.
export const JOB_SELECT = `
  id, job_no, status, total, adjustment, payment_method, queued_at, started_at, done_at, created_at, staff_id,
  void_reason, cancel_reason,
  vehicle:vehicles(plate_number, model),
  customer:customers(full_name, contact_number),
  staff:staff(full_name),
  washers:job_staff(staff:staff(id, full_name)),
  vehicle_type:vehicle_types(name),
  items:job_items(description, charged_price)
`;

export function asJobs(data: unknown): JobRow[] {
  return ((data as JobRow[] | null) ?? []).map((j) => ({
    ...j,
    total: Number(j.total),
    adjustment: Number(j.adjustment ?? 0),
    washers: j.washers ?? [],
  }));
}

// Names of everyone who worked on a job, for example "Mark, Jun".
// Jobs saved before the multi-washer update fall back to the single washer.
export function washerNames(job: JobRow, firstNamesOnly = false): string {
  const names = job.washers.map((w) => w.staff?.full_name).filter((n): n is string => Boolean(n));
  const list = names.length ? names : job.staff?.full_name ? [job.staff.full_name] : [];
  return list.map((n) => (firstNamesOnly ? n.split(" ")[0] : n)).join(", ");
}

export async function washersOnDuty(supabase: SupabaseClient, today: string) {
  const { data } = await supabase
    .from("staff_duty")
    .select("staff:staff(id, full_name, is_active)")
    .eq("duty_date", today);
  return ((data as unknown as { staff: { id: string; full_name: string; is_active: boolean } | null }[]) ?? [])
    .map((d) => d.staff)
    .filter((s): s is { id: string; full_name: string; is_active: boolean } => Boolean(s?.is_active))
    .sort((a, b) => a.full_name.localeCompare(b.full_name));
}
