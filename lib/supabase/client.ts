import { createBrowserClient } from "@supabase/ssr";

// Supabase client for the browser. Used only for live updates (Realtime);
// every change to data goes through Server Actions.
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
