import type { Metadata } from "next";
import { Suspense } from "react";
import { SalesFilters } from "./sales-filters";
import { LiveSearch } from "@/components/live-search";
import { RangePicker } from "@/components/range-picker";
import { Card, PageHeader } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { asJobs, JOB_SELECT, washerNames } from "@/lib/jobs";
import { dateLabel, manilaHour, peso, timeLabel } from "@/lib/format";
import { canonicalPlate } from "@/lib/plates";
import { resolveRange } from "@/lib/range";
import { uuidSchema } from "@/lib/validation";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Sales" };

export default async function SalesPage({ searchParams }: PageProps<"/sales">) {
  await getCurrentUser();
  const sp = await searchParams;
  const range = resolveRange(sp);
  const { from, to, label } = range;
  const period = range.period;

  // Filters from the URL, each checked before use.
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
  const method = one(sp.method) === "cash" || one(sp.method) === "gcash" ? one(sp.method) : "";
  const washer = uuidSchema.safeParse(one(sp.washer)).success ? one(sp.washer) : "";
  const typeId = /^\d{1,6}$/.test(one(sp.type)) ? Number(one(sp.type)) : null;
  const service = one(sp.service).slice(0, 80);
  const search = one(sp.q).replace(/[^\p{L}\d\s-]/gu, "").trim().toUpperCase().slice(0, 40);

  const supabase = await createClient();
  let query = supabase.from("jobs").select(JOB_SELECT).eq("status", "done").gte("done_at", from).lt("done_at", to);
  if (method) query = query.eq("payment_method", method);
  if (typeId) query = query.eq("vehicle_type_id", typeId);
  const [{ data, error }, { data: staffList }, { data: typeList }, { data: serviceList }] = await Promise.all([
    query.order("done_at", { ascending: false }),
    supabase.from("staff").select("id, full_name, is_active").order("full_name"),
    supabase.from("vehicle_types").select("id, name").order("sort_order"),
    supabase.from("services").select("name").order("sort_order"),
  ]);
  const plateSearch = canonicalPlate(search);
  const jobs = asJobs(data, error).filter(
    (j) =>
      (!washer || j.washers.some((w) => w.staff?.id === washer)) &&
      (!service || j.items.some((i) => i.description === service)) &&
      (!search ||
        (j.vehicle?.plate_number ?? "").includes(plateSearch || search) ||
        (j.customer?.full_name ?? "").toUpperCase().includes(search)),
  );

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
      />
      <RangePicker
        basePath="/sales"
        keep={Object.fromEntries(
          Object.entries({ method, washer, type: typeId ? String(typeId) : "", service, q: one(sp.q) }).filter(([, v]) => v),
        )}
        range={range}
        error={range.error}
      />
      <Suspense>
        <SalesFilters
          washers={(staffList ?? []).map((w) => ({ value: w.id, label: w.is_active ? w.full_name : `${w.full_name} (inactive)` }))}
          vehicleTypes={(typeList ?? []).map((t) => ({ value: String(t.id), label: t.name }))}
          services={(serviceList ?? []).map((sv) => ({ value: sv.name, label: sv.name }))}
        />
        <LiveSearch placeholder="Find a plate or customer in these sales" label="Search sales by plate or customer" />
      </Suspense>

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
        <table className="w-full min-w-[780px] text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-left text-xs text-gray-600">
              <th scope="col" className="px-5 py-2 font-semibold">{period === "today" ? "Time" : "Date"}</th>
              <th scope="col" className="px-3 py-2 font-semibold">Plate</th>
              <th scope="col" className="px-3 py-2 font-semibold">Vehicle</th>
              <th scope="col" className="px-3 py-2 font-semibold">Services</th>
              <th scope="col" className="px-3 py-2 font-semibold">Washer</th>
              <th scope="col" className="px-3 py-2 font-semibold">Method</th>
              <th scope="col" className="px-5 py-2 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {jobs.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-10 text-center text-gray-600">No sales match these dates and filters.</td>
              </tr>
            ) : (
              jobs.map((j) => (
                <tr key={j.id} className="border-b border-gray-100 last:border-0">
                  <td className="px-5 py-3 text-gray-600">{period === "today" ? timeLabel(j.done_at) : dateLabel(j.done_at)}</td>
                  <td className="px-3 py-3 font-bold">{j.vehicle?.plate_number}</td>
                  <td className="px-3 py-3 text-gray-700">{[j.vehicle_type?.name, j.vehicle?.model].filter(Boolean).join(" · ")}</td>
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
