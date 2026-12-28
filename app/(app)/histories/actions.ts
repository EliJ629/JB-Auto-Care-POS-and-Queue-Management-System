"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { reasonSchema, uuidSchema, type ActionResult } from "@/lib/validation";

// Admin only: void a paid sale. The record stays, marked void with the reason,
// and the change is written to the audit log by the database.
export async function voidJob(jobId: string, reason: string): Promise<ActionResult> {
  await requireAdmin();
  const id = uuidSchema.safeParse(jobId);
  const why = reasonSchema.safeParse(reason);
  if (!id.success) return { ok: false, message: "Unknown job." };
  if (!why.success) return { ok: false, message: why.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("jobs")
    .update({ status: "void", void_reason: why.data })
    .eq("id", id.data)
    .eq("status", "done")
    .select("id");
  if (error || !data?.length) return { ok: false, message: "Only paid jobs can be voided." };

  await supabase.from("payments").update({ status: "refunded" }).eq("job_id", id.data).eq("status", "paid");

  revalidatePath("/histories");
  revalidatePath("/sales");
  return { ok: true };
}
