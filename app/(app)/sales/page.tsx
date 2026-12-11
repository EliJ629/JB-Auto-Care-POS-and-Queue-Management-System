import type { Metadata } from "next";
import { Card, PageHeader, Tabs } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { asJobs, JOB_SELECT, washerNames } from "@/lib/jobs";
import { dateLabel, manilaHour, parsePeriod, periodRange, peso, timeLabel } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Sales" };

export default async function SalesPage({ searchParams }: PageProps<"/sales">) {
  await getCurrentUser();
  const { period: rawPeriod } = await searchParams;
  const period = parsePeriod(rawPeriod);
  const { from, to, label } = periodRange(period);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("jobs")
    .select(JOB_SELECT)
    .eq("status", "done")
    .gte("done_at", from)
    .lt("done_at", to)
    .order("done_at", { ascending: false });
  const jobs = asJobs(data, error);

  const total = jobs.reduce((s, j) => s + j.total, 0);
  const cash = jobs.filter((j) => j.payment_method === "cash");
  const gcash = jobs.filter((j) => j.payment_method === "gcash");
  const cashTotal = cash.reduce((s, j) => s + j.total, 0);
  const gcashTotal = gcash.reduce((s, j) => s + j.total, 0);

  // Cars per hour, 7 AM to 7 PM.
  const hours = Array.from({ length: 13 }, (_, i) => i + 7);
  const perHour = hours.map((h) => jobs.filter((j) => j.done_at && manilaHour(j.done_at) === h).length);
  const maxHour = Math.max(1, ...perHour);
  const busiest = perHour.some((n) => n > 0) ? hours[perHour.indexOf(Math.max(...perHour))] : null;

  // Top services by number of jobs.
  const serviceCounts = new Map<string, number>();
  for (const j of jobs) for (const i of j.items) serviceCounts.set(i.description, (serviceCounts.get(i.description) ?? 0) + 1);
  const top = [...serviceCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const topMax = Math.max(1, ...top.map(([, n]) => n));

  const hourLabel = (h: number) => `${h % 12 === 0 ? 12 : h % 12}${h < 12 ? "a" : "p"}`;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Sales"
        subtitle={label}
        actions={
          <Tabs
            items={[
              { href: "/sales?period=today", label: "Today", active: period === "today" },
              { href: "/sales?period=week", label: "Week", active: period === "week" },
              { href: "/sales?period=month", label: "Month", active: period === "month" },
            ]}
          />
        }
      />

      <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3.5">
        <div className="rounded-2xl bg-ink px-5 py-4 text-white">
          <div className="text-sm text-gray-300">Total sales, {jobs.length} jobs</div>
          <div className="mt-1 text-3xl font-extrabold">{peso(total)}</div>
        </div>
        <Kpi label={`Cash · ${cash.length} jobs`} value={peso(cashTotal)} dot="bg-green-700" />
        <Kpi label={`GCash · ${gcash.length} jobs`} value={peso(gcashTotal)} dot="bg-blue-700" />
        <Kpi label="Average per job" value={peso(jobs.length ? total / jobs.length : 0)} />
      </div>

      <div className="flex flex-wrap gap-3.5">
        <Card className="flex min-w-0 flex-[3_1_420px] flex-col gap-2.5 p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="font-bold">Cars per hour</h2>
            <span className="text-sm text-gray-600">{busiest !== null ? `Busiest: ${hourLabel(busiest)}` : "No sales yet"}</span>
          </div>
          <div className="flex h-32 items-end gap-1.5" role="img" aria-label="Cars finished per hour">
            {perHour.map((n, i) => (
              <div
                key={i}
                title={`${hourLabel(hours[i])}: ${n}`}
                className={`flex-1 rounded-t-md ${hours[i] === busiest ? "bg-brand" : "bg-red-300"}`}
                style={{ height: `${Math.max(2, (n / maxHour) * 100)}%` }}
              />
            ))}
          </div>
          <div className="flex gap-1.5 text-[11px] text-gray-600">
            {hours.map((h) => (
              <span key={h} className="flex-1 text-center">
                {hourLabel(h)}
              </span>
            ))}
          </div>
        </Card>
        <Card className="flex min-w-0 flex-[2_1_280px] flex-col gap-3 p-5">
          <h2 className="font-bold">Top services</h2>
          {top.length === 0 ? <p className="text-sm text-gray-600">No sales yet.</p> : null}
          {top.map(([name, n]) => (
            <div key={name} className="flex flex-col gap-1">
              <div className="flex justify-between text-sm">
                <span>{name}</span>
                <b>{n} jobs</b>
              </div>
              <div className="h-2 rounded bg-gray-100">
                <div className="h-2 rounded bg-brand" style={{ width: `${(n / topMax) * 100}%` }} />
              </div>
            </div>
          ))}
        </Card>
      </div>

      <Card className="overflow-x-auto">
        <h2 className="px-5 pb-2 pt-4 font-bold">Transactions</h2>
        <table className="w-full min-w-[680px] text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-left text-xs text-gray-600">
              <th scope="col" className="px-5 py-2 font-semibold">{period === "today" ? "Time" : "Date"}</th>
              <th scope="col" className="px-3 py-2 font-semibold">Plate</th>
              <th scope="col" className="px-3 py-2 font-semibold">Services</th>
              <th scope="col" className="px-3 py-2 font-semibold">Washer</th>
              <th scope="col" className="px-3 py-2 font-semibold">Method</th>
              <th scope="col" className="px-5 py-2 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {jobs.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-gray-600">No sales in this period.</td>
              </tr>
            ) : (
              jobs.map((j) => (
                <tr key={j.id} className="border-b border-gray-100 last:border-0">
                  <td className="px-5 py-3 text-gray-600">{period === "today" ? timeLabel(j.done_at) : dateLabel(j.done_at)}</td>
                  <td className="px-3 py-3 font-bold">{j.vehicle?.plate_number}</td>
                  <td className="px-3 py-3">{j.items.map((i) => i.description).join(", ")}</td>
                  <td className="px-3 py-3">{washerNames(j)}</td>
                  <td className={`px-3 py-3 font-bold ${j.payment_method === "gcash" ? "text-blue-700" : "text-green-700"}`}>
                    {j.payment_method === "gcash" ? "GCash" : "Cash"}
                  </td>
                  <td className="px-5 py-3 text-right font-bold">{peso(j.total)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

function Kpi({ label, value, dot }: { label: string; value: string; dot?: string }) {
  return (
    <Card className="px-5 py-4">
      <div className="flex items-center gap-1.5 text-sm text-gray-600">
        {dot ? <span className={`h-2.5 w-2.5 rounded-full ${dot}`} aria-hidden="true" /> : null}
        {label}
      </div>
      <div className="mt-1 text-3xl font-extrabold">{value}</div>
    </Card>
  );
}
