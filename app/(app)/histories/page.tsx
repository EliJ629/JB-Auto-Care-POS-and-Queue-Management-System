import type { Metadata } from "next";
import Link from "next/link";
import { VoidButton } from "./void-button";
import { Badge, Card, PageHeader, Tabs } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { asJobs, JOB_SELECT } from "@/lib/jobs";
import { dateLabel, parsePeriod, periodRange, peso, timeLabel, type Period } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Histories" };

type Tab = "jobs" | "washers" | "shifts";

export default async function HistoriesPage({ searchParams }: PageProps<"/histories">) {
  const user = await getCurrentUser();
  const sp = await searchParams;
  const tab: Tab = sp.tab === "jobs" || sp.tab === "shifts" ? sp.tab : "washers";
  const period = parsePeriod(sp.period);
  const { from, to } = periodRange(period);
  const link = (t: Tab, p: Period) => `/histories?tab=${t}&period=${p}`;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Histories"
        actions={
          <Tabs
            items={[
              { href: link("jobs", period), label: "Jobs", active: tab === "jobs" },
              { href: link("washers", period), label: "Washers", active: tab === "washers" },
              { href: link("shifts", period), label: "Shifts", active: tab === "shifts" },
            ]}
          />
        }
      />
      <div className="flex flex-wrap gap-2">
        {(["today", "week", "month"] as const).map((p) => (
          <Link
            key={p}
            href={link(tab, p)}
            aria-current={p === period ? "page" : undefined}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${p === period ? "bg-ink text-white" : "bg-white shadow-[0_0_0_1px_#e5e7eb]"}`}
          >
            {p === "today" ? "Today" : p === "week" ? "Last 7 days" : "This month"}
          </Link>
        ))}
      </div>

      {tab === "jobs" ? <JobsTab from={from} to={to} isAdmin={user.role === "admin"} /> : null}
      {tab === "washers" ? <WashersTab from={from} to={to} period={period} /> : null}
      {tab === "shifts" ? <ShiftsTab from={from} to={to} /> : null}
    </div>
  );
}

async function JobsTab({ from, to, isAdmin }: { from: string; to: string; isAdmin: boolean }) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("jobs")
    .select(JOB_SELECT)
    .in("status", ["done", "cancelled", "void"])
    .gte("created_at", from)
    .lt("created_at", to)
    .order("created_at", { ascending: false })
    .limit(300);
  const jobs = asJobs(data);
  const tone = { done: "green", cancelled: "gray", void: "red", queued: "amber", ongoing: "blue" } as const;

  return (
    <Card className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-sm">
        <thead>
          <tr className="border-b border-gray-200 text-left text-xs text-gray-600">
            <th scope="col" className="px-5 py-3 font-semibold">Job</th>
            <th scope="col" className="px-3 py-3 font-semibold">Date</th>
            <th scope="col" className="px-3 py-3 font-semibold">Plate</th>
            <th scope="col" className="px-3 py-3 font-semibold">Services</th>
            <th scope="col" className="px-3 py-3 font-semibold">Washer</th>
            <th scope="col" className="px-3 py-3 font-semibold">Status</th>
            <th scope="col" className="px-3 py-3 text-right font-semibold">Amount</th>
            {isAdmin ? <th scope="col" className="px-5 py-3 text-right font-semibold">Admin</th> : null}
          </tr>
        </thead>
        <tbody>
          {jobs.length === 0 ? (
            <tr>
              <td colSpan={isAdmin ? 8 : 7} className="px-5 py-10 text-center text-gray-600">No closed jobs in this period.</td>
            </tr>
          ) : (
            jobs.map((j) => (
              <tr key={j.id} className="border-b border-gray-100 align-top last:border-0">
                <td className="px-5 py-3 text-gray-600">#{j.job_no}</td>
                <td className="px-3 py-3 text-gray-600">
                  {dateLabel(j.created_at)} {timeLabel(j.created_at)}
                </td>
                <td className="px-3 py-3 font-bold">{j.vehicle?.plate_number}</td>
                <td className="px-3 py-3">{j.items.map((i) => i.description).join(", ")}</td>
                <td className="px-3 py-3">{j.staff?.full_name}</td>
                <td className="px-3 py-3">
                  <Badge tone={tone[j.status]}>{j.status === "done" ? (j.payment_method === "gcash" ? "Paid, GCash" : "Paid, cash") : j.status}</Badge>
                  {j.void_reason || j.cancel_reason ? <div className="mt-1 text-xs text-gray-600">{j.void_reason ?? j.cancel_reason}</div> : null}
                </td>
                <td className="px-3 py-3 text-right font-bold">{peso(j.total)}</td>
                {isAdmin ? <td className="px-5 py-3 text-right">{j.status === "done" ? <VoidButton jobId={j.id} /> : null}</td> : null}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </Card>
  );
}

async function WashersTab({ from, to, period }: { from: string; to: string; period: Period }) {
  const supabase = await createClient();
  const [{ data: staff }, { data: jobs }] = await Promise.all([
    supabase.from("staff").select("id, full_name, commission_rate").order("full_name"),
    supabase.from("jobs").select("staff_id, total").eq("status", "done").gte("done_at", from).lt("done_at", to),
  ]);
  const rows = (staff ?? [])
    .map((s) => {
      const mine = (jobs ?? []).filter((j) => j.staff_id === s.id);
      const value = mine.reduce((sum, j) => sum + Number(j.total), 0);
      return { ...s, vehicles: mine.length, value };
    })
    .filter((r) => r.vehicles > 0)
    .sort((a, b) => b.vehicles - a.vehicles);
  const showCommission = rows.some((r) => r.commission_rate !== null);

  return (
    <Card className="overflow-x-auto">
      <div className="px-5 pb-2 pt-4">
        <h2 className="font-bold">Work per washer</h2>
        <p className="text-sm text-gray-600">Click a washer to see every vehicle and package they handled.</p>
      </div>
      <table className="w-full min-w-[520px] text-[15px]">
        <thead>
          <tr className="border-b border-gray-200 text-left text-xs text-gray-600">
            <th scope="col" className="px-5 py-3 font-semibold">Washer</th>
            <th scope="col" className="px-3 py-3 text-right font-semibold">Vehicles</th>
            <th scope="col" className="px-3 py-3 text-right font-semibold">Job value</th>
            {showCommission ? <th scope="col" className="px-5 py-3 text-right font-semibold">Commission</th> : null}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={showCommission ? 4 : 3} className="px-5 py-10 text-center text-gray-600">No finished jobs in this period.</td>
            </tr>
          ) : (
            rows.map((r) => (
              <tr key={r.id} className="border-b border-gray-100 last:border-0">
                <th scope="row" className="px-5 py-3.5 text-left font-bold">
                  <Link href={`/histories/washers/${r.id}?period=${period}`} className="hover:text-brand hover:underline">
                    {r.full_name} ›
                  </Link>
                </th>
                <td className="px-3 py-3.5 text-right font-extrabold">{r.vehicles}</td>
                <td className="px-3 py-3.5 text-right">{peso(r.value)}</td>
                {showCommission ? (
                  <td className="px-5 py-3.5 text-right">{r.commission_rate !== null ? peso((r.value * Number(r.commission_rate)) / 100) : ""}</td>
                ) : null}
              </tr>
            ))
          )}
        </tbody>
        {rows.length > 0 ? (
          <tfoot>
            <tr className="border-t border-gray-200 bg-gray-50 font-extrabold">
              <th scope="row" className="px-5 py-3 text-left">Total</th>
              <td className="px-3 py-3 text-right">{rows.reduce((s, r) => s + r.vehicles, 0)}</td>
              <td className="px-3 py-3 text-right">{peso(rows.reduce((s, r) => s + r.value, 0))}</td>
              {showCommission ? <td className="px-5 py-3" /> : null}
            </tr>
          </tfoot>
        ) : null}
      </table>
    </Card>
  );
}

async function ShiftsTab({ from, to }: { from: string; to: string }) {
  const supabase = await createClient();
  const { data: shifts } = await supabase
    .from("shifts")
    .select("id, started_at, ended_at, opening_float, cash_counted, manager:profiles(full_name)")
    .gte("started_at", from)
    .lt("started_at", to)
    .order("started_at", { ascending: false });
  const ids = (shifts ?? []).map((s) => s.id);
  const { data: payments } = ids.length
    ? await supabase.from("payments").select("shift_id, method, amount").eq("status", "paid").in("shift_id", ids)
    : { data: [] };

  return (
    <Card className="overflow-x-auto">
      <table className="w-full min-w-[820px] text-sm">
        <thead>
          <tr className="border-b border-gray-200 text-left text-xs text-gray-600">
            <th scope="col" className="px-5 py-3 font-semibold">Manager</th>
            <th scope="col" className="px-3 py-3 font-semibold">Started</th>
            <th scope="col" className="px-3 py-3 font-semibold">Ended</th>
            <th scope="col" className="px-3 py-3 text-right font-semibold">Cash sales</th>
            <th scope="col" className="px-3 py-3 text-right font-semibold">GCash sales</th>
            <th scope="col" className="px-3 py-3 text-right font-semibold">Expected cash</th>
            <th scope="col" className="px-3 py-3 text-right font-semibold">Counted</th>
            <th scope="col" className="px-5 py-3 text-right font-semibold">Difference</th>
          </tr>
        </thead>
        <tbody>
          {(shifts ?? []).length === 0 ? (
            <tr>
              <td colSpan={8} className="px-5 py-10 text-center text-gray-600">No shifts in this period.</td>
            </tr>
          ) : (
            (shifts ?? []).map((s) => {
              const mine = (payments ?? []).filter((p) => p.shift_id === s.id);
              const cash = mine.filter((p) => p.method === "cash").reduce((sum, p) => sum + Number(p.amount), 0);
              const gcash = mine.filter((p) => p.method === "gcash").reduce((sum, p) => sum + Number(p.amount), 0);
              const expected = Number(s.opening_float) + cash;
              const counted = s.cash_counted === null ? null : Number(s.cash_counted);
              const diff = counted === null ? null : counted - expected;
              const manager = s.manager as unknown as { full_name: string } | null;
              return (
                <tr key={s.id} className="border-b border-gray-100 last:border-0">
                  <th scope="row" className="px-5 py-3 text-left font-bold">{manager?.full_name}</th>
                  <td className="px-3 py-3">{dateLabel(s.started_at)} {timeLabel(s.started_at)}</td>
                  <td className="px-3 py-3">{s.ended_at ? timeLabel(s.ended_at) : <Badge tone="blue">Open</Badge>}</td>
                  <td className="px-3 py-3 text-right">{peso(cash)}</td>
                  <td className="px-3 py-3 text-right">{peso(gcash)}</td>
                  <td className="px-3 py-3 text-right font-bold">{peso(expected)}</td>
                  <td className="px-3 py-3 text-right">{counted === null ? "" : peso(counted)}</td>
                  <td className={`px-5 py-3 text-right font-bold ${diff === null ? "" : diff < 0 ? "text-red-700" : diff > 0 ? "text-amber-700" : "text-green-700"}`}>
                    {diff === null ? "" : diff === 0 ? "Exact" : `${diff > 0 ? "+" : "-"}${peso(Math.abs(diff))}`}
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </Card>
  );
}
