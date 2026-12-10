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

  if (error || !data.user) {
    // Shows the real cause in the server logs (Vercel: Logs tab).
    console.error("Sign-in failed:", error?.code, error?.status, error?.message);
    // Same message for a wrong email or a wrong password, so the form doesn't
    // reveal which accounts exist.
    if (error?.code === "invalid_credentials") {
      return { ok: false, message: "Email or password is incorrect." };
    }
    if (error?.code === "email_not_confirmed") {
      return { ok: false, message: "This account isn't confirmed yet. Confirm it in Supabase under Authentication, Users." };
    }
    return { ok: false, message: "Can't reach the sign-in service. Check the Supabase URL and key settings." };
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
