"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { CANCEL_REASONS } from "@/lib/cancel";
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

  // The database function checks the job is still queued and its washers are
  // free, so two tablets can't start the same car twice.
  const { error } = await supabase.rpc("start_job", { p_job_id: id.data });
  if (error) return { ok: false, message: error.message };
  revalidatePath("/home");
  return { ok: true };
}

// Cancel a job that hasn't been paid (customer left). A reason is required.
export async function cancelJob(jobId: string, choice: string, otherText: string): Promise<ActionResult> {
  await getCurrentUser();
  const id = uuidSchema.safeParse(jobId);
  if (!id.success) return { ok: false, message: "Unknown job." };
  // The reason comes from the list; "Other" needs a typed reason.
  if (!(CANCEL_REASONS as readonly string[]).includes(choice)) return { ok: false, message: "Choose a reason from the list." };
  let reason: string = choice;
  if (choice === "Other") {
    const why = reasonSchema.safeParse(otherText);
    if (!why.success) return { ok: false, message: why.error.issues[0].message };
    reason = `Other: ${why.data}`;
  }

  // The database also refuses a car washed for 10 minutes or more.
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_job", { p_job_id: id.data, p_reason: reason });
  if (error) return { ok: false, message: error.message };
  revalidatePath("/home");
  return { ok: true };
}
