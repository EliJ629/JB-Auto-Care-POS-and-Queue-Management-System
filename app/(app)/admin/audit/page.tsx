import type { Metadata } from "next";
import Link from "next/link";
import { Card, PageHeader } from "@/components/ui";
import { dateLabel, timeLabel } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Audit log" };

const TABLE_LABELS: Record<string, string> = {
  service_prices: "Price",
  services: "Service",
  staff: "Washer",
  profiles: "Account",
  payments: "Payment",
  jobs: "Job",
};

// Shows what changed in a short, readable form.
function summary(table: string, before: Record<string, unknown> | null, after: Record<string, unknown> | null) {
  if (table === "service_prices" && before && after) return `${before.price} to ${after.price}`;
  if (table === "jobs" && before && after) {
    const reason = after.void_reason ? `: ${after.void_reason}` : after.cancel_reason ? `: ${after.cancel_reason}` : "";
    return `${before.status} to ${after.status}${reason}`;
  }
  if (table === "payments" && after) return `${after.method} ${after.amount} (${after.status})`;
  if (table === "profiles" && after) return `${after.full_name}: ${after.role}, ${after.is_active ? "active" : "turned off"}`;
  if (table === "staff" && after) return `${after.full_name}${after.is_active === false ? " (inactive)" : ""}`;
  return "";
}

export default async function AuditPage() {
  const supabase = await createClient();
  const [{ data: rows }, { data: profiles }] = await Promise.all([
    supabase.from("audit_log").select("id, actor_id, action, table_name, before, after, created_at").order("id", { ascending: false }).limit(200),
    supabase.from("profiles").select("id, full_name"),
  ]);
  const names = new Map((profiles ?? []).map((p) => [p.id, p.full_name]));

  return (
    <div className="flex flex-col gap-5">
      <Link href="/settings" className="self-start text-sm font-semibold text-gray-700 hover:underline">
        ‹ Settings / Admin
      </Link>
      <PageHeader title="Audit log" subtitle="Price changes, payments, voids and account changes, newest first (last 200)." />
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-left text-xs text-gray-600">
              <th scope="col" className="px-5 py-3 font-semibold">When</th>
              <th scope="col" className="px-3 py-3 font-semibold">Who</th>
              <th scope="col" className="px-3 py-3 font-semibold">What</th>
              <th scope="col" className="px-5 py-3 font-semibold">Change</th>
            </tr>
          </thead>
          <tbody>
            {(rows ?? []).map((r) => (
              <tr key={r.id} className="border-b border-gray-100 last:border-0">
                <td className="px-5 py-3 text-gray-600">{dateLabel(r.created_at)} {timeLabel(r.created_at)}</td>
                <td className="px-3 py-3">{r.actor_id ? names.get(r.actor_id) ?? "Unknown" : "System"}</td>
                <td className="px-3 py-3 font-semibold">
                  {TABLE_LABELS[r.table_name] ?? r.table_name} {r.action}
                </td>
                <td className="px-5 py-3">{summary(r.table_name, r.before, r.after)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
