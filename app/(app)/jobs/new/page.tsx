import type { Metadata } from "next";
import Link from "next/link";
import { NewJobForm } from "./new-job-form";
import { Notice, PageHeader } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { loadCatalog } from "@/lib/catalog";
import { manilaToday } from "@/lib/format";
import { busyWasherIds, washersOnDuty } from "@/lib/jobs";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "New job" };

export default async function NewJobPage() {
  const user = await getCurrentUser();
  const supabase = await createClient();
  const [catalog, washers, busy] = await Promise.all([loadCatalog(supabase), washersOnDuty(supabase, manilaToday()), busyWasherIds(supabase)]);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="New job"
        actions={
          <Link href="/home" className="text-sm font-semibold text-gray-700 hover:underline">
            Back to job board
          </Link>
        }
      />
      {!user.shiftId ? (
        <Notice tone="warning">You have no open shift. Sign out and sign in again to start one.</Notice>
      ) : washers.length === 0 ? (
        <Notice tone="warning">
          No washers are on duty today. Pick them in{" "}
          <Link href="/settings" className="font-bold underline">
            Settings
          </Link>{" "}
          first.
        </Notice>
      ) : (
        <NewJobForm catalog={catalog} washers={washers.map((w) => ({ id: w.id, name: w.full_name }))} busyIds={[...busy]} />
      )}
    </div>
  );
}
