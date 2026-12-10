"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { fieldErrors, loginSchema, type ActionResult } from "@/lib/validation";

export async function login(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    openingFloat: formData.get("openingFloat") || 0,
  });
  if (!parsed.success) {
    return { ok: false, errors: fieldErrors(parsed.error) };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  // Same message for a wrong email or a wrong password, so the form doesn't
  // reveal which accounts exist.
  if (error || !data.user) {
    return { ok: false, message: "Email or password is incorrect." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_active")
    .eq("id", data.user.id)
    .maybeSingle();

  if (!profile?.is_active) {
    await supabase.auth.signOut();
    return { ok: false, message: "This account is turned off. Ask the Admin." };
  }

  // Signing in puts the user on duty: open a shift unless one is already open.
  const { data: open } = await supabase
    .from("shifts")
    .select("id")
    .eq("manager_id", data.user.id)
    .is("ended_at", null)
    .maybeSingle();

  if (!open) {
    const { error: shiftError } = await supabase
      .from("shifts")
      .insert({ manager_id: data.user.id, opening_float: parsed.data.openingFloat });
    if (shiftError) {
      return { ok: false, message: "Signed in, but the shift couldn't be opened. Try again." };
    }
  }

  redirect("/home");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
