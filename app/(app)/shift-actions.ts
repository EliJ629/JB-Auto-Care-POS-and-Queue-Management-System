"use server";

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { closeShiftSchema, fieldErrors, type ActionResult } from "@/lib/validation";

export interface ShiftSummary {
  hasShift: boolean;
  openingFloat: number;
  cashSales: number;
  gcashSales: number;
  expectedCash: number;
  openJobs: number;
}

// Figures shown in the Log Out pop-up before the shift is closed.
export async function getShiftSummary(): Promise<ShiftSummary> {
  const user = await getCurrentUser();
  const supabase = await createClient();
  if (!user.shiftId) {
    return { hasShift: false, openingFloat: 0, cashSales: 0, gcashSales: 0, expectedCash: 0, openJobs: 0 };
  }

  const [{ data: shift }, { data: payments }, { count }] = await Promise.all([
    supabase.from("shifts").select("opening_float").eq("id", user.shiftId).single(),
    supabase.from("payments").select("method, amount").eq("shift_id", user.shiftId).eq("status", "paid"),
    supabase.from("jobs").select("id", { count: "exact", head: true }).in("status", ["queued", "ongoing"]),
  ]);
  const sum = (method: string) =>
    (payments ?? []).filter((p) => p.method === method).reduce((s, p) => s + Number(p.amount), 0);
  const openingFloat = Number(shift?.opening_float ?? 0);
  const cashSales = sum("cash");

  return {
    hasShift: true,
    openingFloat,
    cashSales,
    gcashSales: sum("gcash"),
    expectedCash: openingFloat + cashSales,
    openJobs: count ?? 0,
  };
}

// Closes the shift with the counted drawer cash, then signs out.
export async function closeShiftAndLogOut(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const user = await getCurrentUser();
  const supabase = await createClient();

  if (user.shiftId) {
    const parsed = closeShiftSchema.safeParse({ cashCounted: formData.get("cashCounted") });
    if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };
    const { error } = await supabase
      .from("shifts")
      .update({ ended_at: new Date().toISOString(), cash_counted: parsed.data.cashCounted })
      .eq("id", user.shiftId)
      .is("ended_at", null);
    if (error) return { ok: false, message: "Couldn't close the shift. Try again." };
  }

  await supabase.auth.signOut();
  redirect(user.shiftId ? "/login?error=closed" : "/login");
}
