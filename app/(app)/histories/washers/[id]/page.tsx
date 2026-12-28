import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RangePicker } from "@/components/range-picker";
import { Card, PageHeader } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { asJobs, JOB_SELECT } from "@/lib/jobs";
import { dateLabel, peso, timeLabel } from "@/lib/format";
import { resolveRange } from "@/lib/range";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation";

export const metadata: Metadata = { title: "Washer history" };

export default async function WasherDetailPage({ params, searchParams }: PageProps<"/histories/washers/[id]">) {
  await getCurrentUser();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const range = resolveRange(await searchParams);
  const { from, to, label } = range;

  const supabase = await createClient();
  const { data: washer } = await supabase.from("staff").select("id, full_name, commission_rate").eq("id", id).maybeSingle();
  if (!washer) notFound();

  const { data, error } = await supabase
    .from("jobs")
    .select(`${JOB_SELECT}, crew:job_staff!inner(staff_id)`)
    .eq("crew.staff_id", id)
    .eq("status", "done")
    .gte("done_at", from)
    .lt("done_at", to)
    .order("done_at", { ascending: false });
  const jobs = asJobs(data, error);

  // A shared car's value is split equally between its washers.
  const share = (j: (typeof jobs)[number]) => j.total / Math.max(1, j.washers.length);
  const value = Math.round(jobs.reduce((s, j) => s + share(j), 0) * 100) / 100;
  const minutes = jobs
    .filter((j) => j.started_at && j.done_at)
    .map((j) => (new Date(j.done_at!).getTime() - new Date(j.started_at!).getTime()) / 60000);
  const avg = minutes.length ? Math.round(minutes.reduce((a, b) => a + b, 0) / minutes.length) : null;

  const packages = new Map<string, number>();
  for (const j of jobs) for (const i of j.items) packages.set(i.description, (packages.get(i.description) ?? 0) + 1);

  return (
    <div className="flex flex-col gap-5">
      <Link href={`/histories?tab=washers&${range.query}`} className="self-start text-sm font-semibold text-gray-700 hover:underline">
        ‹ Histories / Washers
      </Link>
      <PageHeader title={washer.full_name} subtitle={`Washer · ${label}`} />
      <RangePicker basePath={`/histories/washers/${id}`} range={range} error={range.error} />

      <div className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-3.5">
        <Kpi label="Vehicles handled" value={String(jobs.length)} />
        <Kpi label="Value share" value={peso(value)} />
        <Kpi label="Average time" value={avg === null ? "-" : `${avg} min`} />
        <Kpi
          label="Commission"
          value={washer.commission_rate === null ? "Not set" : peso((value * Number(washer.commission_rate)) / 100)}
        />
      </div>

      {packages.size > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-bold">Packages handled:</span>
          {[...packages.entries()].map(([name, n]) => (
            <span key={name} className="rounded-lg bg-white px-3 py-1.5 text-sm font-semibold shadow-[0_0_0_1px_#e5e7eb]">
              {name} × {n}
            </span>
          ))}
        </div>
      ) : null}

      <Card className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-left text-xs text-gray-600">
              <th scope="col" className="px-5 py-3 font-semibold">Date and time</th>
              <th scope="col" className="px-3 py-3 font-semibold">Plate</th>
              <th scope="col" className="px-3 py-3 font-semibold">Vehicle</th>
              <th scope="col" className="px-3 py-3 font-semibold">Services</th>
              <th scope="col" className="px-3 py-3 font-semibold">Payment</th>
              <th scope="col" className="px-5 py-3 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {jobs.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-gray-600">No finished jobs in this period.</td>
              </tr>
            ) : (
              jobs.map((j) => (
                <tr key={j.id} className="border-b border-gray-100 last:border-0">
                  <td className="px-5 py-3 text-gray-600">{dateLabel(j.done_at)} {timeLabel(j.done_at)}</td>
                  <td className="px-3 py-3 font-bold">{j.vehicle?.plate_number}</td>
                  <td className="px-3 py-3">{j.vehicle?.model ?? j.vehicle_type?.name}</td>
                  <td className="px-3 py-3">{j.items.map((i) => i.description).join(", ")}</td>
                  <td className={`px-3 py-3 font-bold ${j.payment_method === "gcash" ? "text-blue-700" : "text-green-700"}`}>
                    {j.payment_method === "gcash" ? "GCash" : "Cash"}
                  </td>
                  <td className="px-5 py-3 text-right font-bold">
                    {peso(j.total)}
                    {j.washers.length > 1 ? <span className="block text-xs font-normal text-gray-600">shared by {j.washers.length}</span> : null}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <Card className="px-4 py-3.5">
      <div className="text-sm text-gray-600">{label}</div>
      <div className="text-2xl font-extrabold">{value}</div>
    </Card>
  );
}
