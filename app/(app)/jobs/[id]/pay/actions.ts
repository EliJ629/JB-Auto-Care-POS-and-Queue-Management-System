"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { createQrPayment, isPaymongoConfigured, isSimulationAllowed } from "@/lib/paymongo";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { cashPaymentSchema, fieldErrors, uuidSchema, type ActionResult } from "@/lib/validation";

// Cash: the database function checks the job is still open, the cash covers
// the total, and saves the payment and the Done status together.
export async function payCash(input: { jobId: string; cashReceived: string }): Promise<ActionResult> {
  await getCurrentUser();
  const parsed = cashPaymentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.rpc("complete_job_payment", {
    p_job_id: parsed.data.jobId,
    p_method: "cash",
    p_cash_received: parsed.data.cashReceived,
  });
  if (error) return { ok: false, message: error.message };

  // Straight back to the job board, which shows "Payment saved".
  revalidatePath("/home");
  redirect("/home?paid=cash");
}

export async function createGcashQr(jobId: string): Promise<ActionResult & { imageUrl?: string }> {
  const user = await getCurrentUser();
  const id = uuidSchema.safeParse(jobId);
  if (!id.success) return { ok: false, message: "Unknown job." };
  if (!isPaymongoConfigured()) {
    return { ok: false, message: "GCash isn't set up yet. Add the PayMongo key, or use the test button below." };
  }

  const supabase = await createClient();
  const { data: job } = await supabase.from("jobs").select("id, job_no, total, status").eq("id", id.data).maybeSingle();
  if (!job || job.status !== "ongoing") return { ok: false, message: "This job is not waiting for payment." };

  try {
    const qr = await createQrPayment(Number(job.total), `JB Auto Care job #${job.job_no}`);
    const { error } = await supabase.from("payments").insert({
      job_id: job.id,
      method: "gcash",
      amount: job.total,
      status: "pending",
      paymongo_intent_id: qr.intentId,
      shift_id: user.shiftId,
    });
    if (error) return { ok: false, message: "Couldn't save the payment request. Try again." };
    return { ok: true, imageUrl: qr.imageUrl };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "PayMongo request failed." };
  }
}

// Fallback check in case the live update is missed.
export async function isJobPaid(jobId: string): Promise<boolean> {
  await getCurrentUser();
  const id = uuidSchema.safeParse(jobId);
  if (!id.success) return false;
  const supabase = await createClient();
  const { data } = await supabase.from("jobs").select("status").eq("id", id.data).maybeSingle();
  return data?.status === "done";
}

// Test mode only: marks the GCash payment as paid without real money, for
// demos. Allowed only with a PayMongo test key (sk_test_), or with no key when
// ALLOW_GCASH_SIMULATION=true. Never with a live key.
export async function simulateGcashPayment(jobId: string): Promise<ActionResult> {
  await getCurrentUser();
  if (!isSimulationAllowed()) return { ok: false, message: "The test payment button is turned off." };
  const id = uuidSchema.safeParse(jobId);
  if (!id.success) return { ok: false, message: "Unknown job." };

  // The database only accepts GCash confirmations from the server itself
  // (like PayMongo's webhook), so this uses the server-only key.
  const admin = createAdminClient();
  const { data: pending } = await admin
    .from("payments")
    .select("paymongo_intent_id")
    .eq("job_id", id.data)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { error } = await admin.rpc("complete_job_payment", {
    p_job_id: id.data,
    p_method: "gcash",
    p_intent_id: pending?.paymongo_intent_id ?? null,
  });
  if (error) return { ok: false, message: error.message };
  revalidatePath("/home");
  redirect("/home?paid=gcash");
}
