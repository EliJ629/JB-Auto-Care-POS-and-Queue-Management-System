import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Role = "manager" | "admin";

export interface CurrentUser {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  shiftId: string | null;
  shiftStartedAt: string | null;
}

// Reads the signed-in user once per request. Sends anyone without a valid,
// active account back to the login page.
export const getCurrentUser = cache(async (): Promise<CurrentUser> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || !profile.is_active) {
    await supabase.auth.signOut();
    redirect("/login?error=inactive");
  }

  const { data: shift } = await supabase
    .from("shifts")
    .select("id, started_at")
    .eq("manager_id", user.id)
    .is("ended_at", null)
    .maybeSingle();

  return {
    id: user.id,
    email: user.email ?? "",
    fullName: profile.full_name,
    role: profile.role as Role,
    shiftId: shift?.id ?? null,
    shiftStartedAt: shift?.started_at ?? null,
  };
});

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (user.role !== "admin") redirect("/home");
  return user;
}
