import "server-only";
import { createClient } from "@supabase/supabase-js";

// Full-access client that bypasses security rules. Only for code that has
// already checked permissions itself: creating accounts (Admin only) and the
// PayMongo webhook. The "server-only" import stops it from reaching the browser.
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new Error("SUPABASE_SECRET_KEY is not set");
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
