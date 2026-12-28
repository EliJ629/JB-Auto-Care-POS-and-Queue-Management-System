"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { busyWasherIds } from "@/lib/jobs";
import { createClient } from "@/lib/supabase/server";
import { reasonSchema, uuidSchema, type ActionResult } from "@/lib/validation";

// Queue -> On-going. The status check in the update stops two devices from
// starting the same car twice.
export async function startJob(jobId: string): Promise<ActionResult> {
  await getCurrentUser();
  const id = uuidSchema.safeParse(jobId);
  if (!id.success) return { ok: false, message: "Unknown job." };

  const supabase = await createClient();

  // The car's washers must be free (not working on another car).
  const [{ data: job }, busy] = await Promise.all([
    supabase.from("jobs").select("staff_id, crew:job_staff(staff:staff(id, full_name))").eq("id", id.data).maybeSingle(),
    busyWasherIds(supabase),
  ]);
  if (!job) return { ok: false, message: "Unknown job." };
  const crew = ((job.crew as unknown as { staff: { id: string; full_name: string } | null }[]) ?? [])
    .map((c) => c.staff)
    .filter((w): w is { id: string; full_name: string } => Boolean(w));
  const busyNames = crew.filter((w) => busy.has(w.id)).map((w) => w.full_name);
  if (busyNames.length > 0) {
    return { ok: false, message: `${busyNames.join(", ")} ${busyNames.length > 1 ? "are" : "is"} still busy on another car. Finish that car first.` };
  }

  const { data, error } = await supabase
    .from("jobs")
    .update({ status: "ongoing", started_at: new Date().toISOString() })
    .eq("id", id.data)
    .eq("status", "queued")
    .select("id");

  if (error || !data?.length) return { ok: false, message: "This job was already started or closed." };
  revalidatePath("/home");
  return { ok: true };
}

// Cancel a job that hasn't been paid (customer left). A reason is required.
export async function cancelJob(jobId: string, reason: string): Promise<ActionResult> {
  await getCurrentUser();
  const id = uuidSchema.safeParse(jobId);
  const why = reasonSchema.safeParse(reason);
  if (!id.success) return { ok: false, message: "Unknown job." };
  if (!why.success) return { ok: false, message: why.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("jobs")
    .update({ status: "cancelled", cancel_reason: why.data })
    .eq("id", id.data)
    .in("status", ["queued", "ongoing"])
    .select("id");

  if (error || !data?.length) return { ok: false, message: "Only unpaid jobs can be cancelled." };
  revalidatePath("/home");
  return { ok: true };
}
