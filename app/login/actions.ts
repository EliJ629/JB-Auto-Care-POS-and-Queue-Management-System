"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { fieldErrors, loginSchema, type ActionResult } from "@/lib/validation";

export async function login(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const typed = {
    email: String(formData.get("email") ?? "").trim().slice(0, 254),
    openingFloat: String(formData.get("openingFloat") ?? "0").slice(0, 12),
  };
  const parsed = loginSchema.safeParse({
    email: formData.get("email") ?? "",
    password: formData.get("password") ?? "",
    openingFloat: formData.get("openingFloat") || 0,
  });
  if (!parsed.success) {
    return { ok: false, errors: fieldErrors(parsed.error), values: typed };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    // Shows the real cause in the server logs (Vercel: Logs tab).
    console.error("Sign-in failed:", error?.code, error?.status, error?.message);
    // One message for a wrong email or a wrong password, so the form doesn't
    // reveal which accounts exist. Both fields are marked.
    if (error?.code === "invalid_credentials") {
      return {
        ok: false,
        message: "Wrong email or password. Check both and try again.",
        errors: { email: " ", password: " " },
        values: typed,
      };
    }
    if (error?.status === 429 || error?.code === "over_request_rate_limit") {
      return { ok: false, message: "Too many sign-in attempts. Wait a few minutes, then try again.", values: typed };
    }
    if (error?.code === "email_not_confirmed") {
      return { ok: false, message: "This account isn't activated yet. Ask the Admin to activate it.", values: typed };
    }
    return { ok: false, message: "Can't connect right now. Check the internet connection and try again.", values: typed };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_active")
    .eq("id", data.user.id)
    .maybeSingle();

  if (!profile?.is_active) {
    await supabase.auth.signOut();
    return { ok: false, message: "This account is turned off. Ask the Admin to turn it back on.", values: typed };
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
