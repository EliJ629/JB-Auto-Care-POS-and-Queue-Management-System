"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { manilaToday } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { closeShiftSchema, fieldErrors, newPasswordSchema, type ActionResult } from "@/lib/validation";

// Saves which washers are working today.
export async function saveDuty(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const user = await getCurrentUser();
  const ids = z.array(z.string().uuid()).max(50).safeParse(formData.getAll("staff"));
  if (!ids.success) return { ok: false, message: "Invalid selection." };

  const supabase = await createClient();
  const today = manilaToday();
  const { data: active } = await supabase.from("staff").select("id").eq("is_active", true);
  const allowed = new Set((active ?? []).map((s) => s.id));
  const chosen = ids.data.filter((id) => allowed.has(id));

  const { error: delError } = await supabase.from("staff_duty").delete().eq("duty_date", today);
  if (delError) return { ok: false, message: "Couldn't save. Try again." };
  if (chosen.length) {
    const { error } = await supabase
      .from("staff_duty")
      .insert(chosen.map((staff_id) => ({ staff_id, duty_date: today, set_by: user.id })));
    if (error) return { ok: false, message: "Couldn't save. Try again." };
  }

  revalidatePath("/settings");
  revalidatePath("/home");
  return { ok: true, message: `${chosen.length} washer${chosen.length === 1 ? "" : "s"} on duty today.` };
}

// Changing a password asks for the current one first, so someone using an
// unlocked counter tablet can't take over the account.
export async function changePassword(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const user = await getCurrentUser();
  const parsed = newPasswordSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { error: checkError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: parsed.data.currentPassword,
  });
  if (checkError) return { ok: false, errors: { currentPassword: "Current password is incorrect" } };

  const { error } = await supabase.auth.updateUser({ password: parsed.data.newPassword });
  if (error) return { ok: false, message: "Couldn't change the password. Try a different one." };
  return { ok: true, message: "Password changed." };
}

// Ends the shift with the counted drawer cash, then signs out.
export async function closeShift(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const user = await getCurrentUser();
  const parsed = closeShiftSchema.safeParse({ cashCounted: formData.get("cashCounted") });
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  if (user.shiftId) {
    const { error } = await supabase
      .from("shifts")
      .update({ ended_at: new Date().toISOString(), cash_counted: parsed.data.cashCounted })
      .eq("id", user.shiftId)
      .is("ended_at", null);
    if (error) return { ok: false, message: "Couldn't close the shift. Try again." };
  }
  await supabase.auth.signOut();
  redirect("/login?error=closed");
}
