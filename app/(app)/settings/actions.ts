"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { manilaToday } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { emailCodeSchema, fieldErrors, newPasswordSchema, type ActionResult } from "@/lib/validation";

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

// Changing a password takes two steps:
// 1. the current password is checked and a one-time code is emailed;
// 2. the code from the email is entered, then the new password is saved.
// Someone at an unlocked counter tablet can't change it without both.

function maskEmail(email: string): string {
  const [name, domain] = email.split("@");
  return `${name.slice(0, 2)}${"*".repeat(Math.max(1, name.length - 2))}@${domain}`;
}

export async function requestPasswordCode(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<ActionResult> {
  const user = await getCurrentUser();
  const parsed = newPasswordSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { error: checkError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: parsed.data.currentPassword,
  });
  if (checkError) return { ok: false, errors: { currentPassword: "Current password is incorrect" } };

  const { error } = await supabase.auth.signInWithOtp({
    email: user.email,
    options: { shouldCreateUser: false },
  });
  if (error) {
    console.error("Password code email failed:", error.code, error.message);
    if (error.status === 429) {
      return { ok: false, message: "A code was sent a moment ago. Wait a minute, then try again." };
    }
    return { ok: false, message: "Couldn't send the code email. Check the email settings in Supabase." };
  }
  return { ok: true, message: `We sent a code to ${maskEmail(user.email)}. It expires in 1 hour.` };
}

export async function confirmPasswordChange(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
  code: string;
}): Promise<ActionResult> {
  const user = await getCurrentUser();
  const parsed = newPasswordSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };
  const code = emailCodeSchema.safeParse(input.code);
  if (!code.success) return { ok: false, errors: { code: code.error.issues[0].message } };

  const supabase = await createClient();
  const { data, error: codeError } = await supabase.auth.verifyOtp({
    email: user.email,
    token: code.data,
    type: "email",
  });
  if (codeError || data.user?.id !== user.id) {
    return { ok: false, errors: { code: "The code is wrong or has expired. Send a new one." } };
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.newPassword });
  if (error) return { ok: false, message: "Couldn't change the password. Try a different one." };
  return { ok: true, message: "Password changed." };
}
