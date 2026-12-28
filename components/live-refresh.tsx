"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// Reloads the server data when jobs change on any device, plus a slow
// fallback refresh so timers stay current if the live connection drops.
export function LiveRefresh({ table = "jobs", intervalMs = 60000 }: { table?: string; intervalMs?: number }) {
  const router = useRouter();

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`live-${table}`)
      .on("postgres_changes", { event: "*", schema: "public", table }, () => router.refresh())
      .subscribe();
    const timer = setInterval(() => router.refresh(), intervalMs);
    return () => {
      clearInterval(timer);
      supabase.removeChannel(channel);
    };
  }, [router, table, intervalMs]);

  return null;
}
