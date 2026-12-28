import type { Metadata } from "next";
import Link from "next/link";
import { JobActions } from "./job-actions";
import { LiveRefresh } from "@/components/live-refresh";
import { Badge, Card, Notice, PageHeader, buttonClass } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { asJobs, JOB_SELECT, washerNames, washersOnDuty, type JobRow } from "@/lib/jobs";
import { manilaToday, minutesSince, peso, periodRange, timeLabel } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Job board" };

const AVERAGE_JOB_MINUTES = 35;

export default async function HomePage({ searchParams }: PageProps<"/home">) {
  const user = await getCurrentUser();
  const { paid } = await searchParams;
  const supabase = await createClient();
  const today = manilaToday();
  const { from, to } = periodRange("today");

  const [active, done, washers] = await Promise.all([
    supabase.from("jobs").select(JOB_SELECT).in("status", ["queued", "ongoing"]).order("created_at"),
    supabase
      .from("jobs")
      .select(JOB_SELECT)
      .eq("status", "done")
      .gte("done_at", from)
      .lt("done_at", to)
      .order("done_at", { ascending: false }),
    washersOnDuty(supabase, today),
  ]);

  const jobs = asJobs(active.data, active.error);
  const busy = busyFrom(jobs);
  const queued = jobs.filter((j) => j.status === "queued");
  const ongoing = jobs.filter((j) => j.status === "ongoing");
  const doneToday = asJobs(done.data, done.error);
  const salesToday = doneToday.reduce((sum, j) => sum + j.total, 0);
  const waitMinutes = Math.round(((queued.length + ongoing.length) * AVERAGE_JOB_MINUTES) / Math.max(1, washers.length));

  return (
    <div className="flex flex-col gap-5">
      <LiveRefresh />
      <PageHeader
        title="Job board"
        subtitle={new Date().toLocaleDateString("en-PH", { timeZone: "Asia/Manila", weekday: "long", month: "long", day: "numeric" })}
        actions={
          <>
            <Stat label="Est. wait, new car" value={waitMinutes === 0 ? "None" : `${waitMinutes} min`} />
            <Stat label="Washers on duty" value={String(washers.length)} />
            <Stat label="Sales today" value={peso(salesToday)} />
            <Link href="/jobs/new" className={`${buttonClass("primary")} h-12 w-full px-5 text-[15px] sm:w-auto`}>
              + New job
            </Link>
          </>
        }
      />

      {paid === "cash" || paid === "gcash" ? <Notice tone="success">Payment saved ({paid === "gcash" ? "GCash" : "Cash"}). The car moved to Done today.</Notice> : null}
      {!user.shiftId ? (
        <Notice tone="warning">You have no open shift. Sign out and sign in again to start one before adding jobs.</Notice>
      ) : null}
      {washers.length === 0 ? (
        <Notice tone="info">
          No washers are on duty today. Pick them in <Link className="font-bold underline" href="/settings">Settings</Link>.
        </Notice>
      ) : null}

      <div className="flex flex-wrap items-start gap-4">
        <Column title="Queue" tone="amber" count={queued.length}>
          {queued.length === 0 ? <Empty>No cars waiting.</Empty> : queued.map((job) => <ActiveCard key={job.id} job={job} busy={busy} />)}
        </Column>
        <Column title="On-going" tone="blue" count={ongoing.length}>
          {ongoing.length === 0 ? <Empty>No cars being washed.</Empty> : ongoing.map((job) => <ActiveCard key={job.id} job={job} busy={busy} />)}
        </Column>
        <Column title="Done today" tone="green" count={doneToday.length}>
          {doneToday.length === 0 ? (
            <Empty>Nothing finished yet today.</Empty>
          ) : (
            doneToday.slice(0, 8).map((job) => <DoneCard key={job.id} job={job} />)
          )}
          {doneToday.length > 8 ? (
            <Link href="/sales" className="py-2 text-center text-sm font-bold text-gray-800 hover:underline">
              View all {doneToday.length} in Sales
            </Link>
          ) : null}
        </Column>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card className="min-w-0 flex-1 px-2.5 py-1.5 sm:flex-none sm:px-4 sm:py-2">
      <div className="truncate text-[11px] text-gray-600 sm:text-xs">{label}</div>
      <div className="truncate text-base font-extrabold sm:text-lg">{value}</div>
    </Card>
  );
}

function Column({ title, tone, count, children }: { title: string; tone: "amber" | "blue" | "green"; count: number; children: React.ReactNode }) {
  const color = { amber: "text-amber-800", blue: "text-blue-800", green: "text-green-800" }[tone];
  return (
    <section aria-label={title} className="flex min-w-0 flex-[1_1_280px] flex-col gap-2.5 rounded-2xl bg-gray-200/70 p-3">
      <div className="flex items-center justify-between px-1.5 py-1">
        <h2 className={`font-extrabold ${color}`}>{title}</h2>
        <Badge tone={tone}>{count}</Badge>
      </div>
      {children}
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="px-2 py-6 text-center text-sm text-gray-600">{children}</p>;
}

// Washers working on a car right now (from the On-going jobs on the board).
function busyFrom(jobs: JobRow[]): Map<string, string> {
  const busy = new Map<string, string>();
  for (const j of jobs.filter((x) => x.status === "ongoing")) {
    for (const w of j.washers) if (w.staff) busy.set(w.staff.id, w.staff.full_name);
  }
  return busy;
}

// Plate, vehicle type and model, shown the same way in every column.
function VehicleInfo({ job }: { job: JobRow }) {
  return (
    <div className="flex items-center gap-3">
      <span className="shrink-0 rounded-md border-2 border-gray-900 bg-white px-2 py-0.5 font-mono text-base font-extrabold tracking-widest text-gray-900">
        {job.vehicle?.plate_number ?? "NO PLATE"}
      </span>
      <dl className="grid min-w-0 grid-cols-[auto_1fr] gap-x-2 text-xs leading-5">
        <dt className="text-gray-500">Type</dt>
        <dd className="truncate font-semibold text-gray-900">{job.vehicle_type?.name ?? "-"}</dd>
        <dt className="text-gray-500">Model</dt>
        <dd className="truncate font-semibold text-gray-900">{job.vehicle?.model || "Not given"}</dd>
      </dl>
    </div>
  );
}

function CardShell({ tone, children }: { tone: "amber" | "blue" | "green"; children: React.ReactNode }) {
  const edge = { amber: "border-l-amber-500", blue: "border-l-blue-600", green: "border-l-green-600" }[tone];
  return <article className={`flex flex-col gap-2.5 rounded-xl border-l-4 bg-white p-3.5 shadow-sm ${edge}`}>{children}</article>;
}

function ActiveCard({ job, busy }: { job: JobRow; busy: Map<string, string> }) {
  const queued = job.status === "queued";
  // A queued car can't start while one of its washers is busy on another car.
  const busyNames = queued ? job.washers.map((w) => w.staff).filter((w) => w && busy.has(w.id)).map((w) => w!.full_name.split(" ")[0]) : [];
  const minutes = minutesSince(queued ? job.queued_at ?? job.created_at : job.started_at);
  return (
    <CardShell tone={queued ? "amber" : "blue"}>
      <div className="flex items-start justify-between gap-2">
        <VehicleInfo job={job} />
        <Badge tone={queued ? "amber" : "blue"}>{queued ? `waiting ${minutes} min` : `${minutes} min`}</Badge>
      </div>
      <div className="flex flex-col gap-0.5 border-t border-gray-100 pt-2 text-sm">
        <div className="text-gray-700">
          {job.customer?.full_name} · <span className="text-gray-500">Job #{job.job_no}</span>
        </div>
        <div>
          {job.items.map((i) => i.description).join(" + ")} · <b>{peso(job.total)}</b>
        </div>
        <div className="text-xs text-gray-600">
          Washer{job.washers.length > 1 ? "s" : ""}: <span className="font-semibold text-gray-800">{washerNames(job)}</span>
        </div>
      </div>
      <JobActions
        jobId={job.id}
        plate={job.vehicle?.plate_number ?? "this car"}
        status={queued ? "queued" : "ongoing"}
        startedAt={job.started_at}
        startBlockedBy={busyNames.length ? `${busyNames.join(", ")} ${busyNames.length > 1 ? "are" : "is"} still busy on another car` : null}
      />
    </CardShell>
  );
}

function DoneCard({ job }: { job: JobRow }) {
  return (
    <CardShell tone="green">
      <div className="flex items-start justify-between gap-2">
        <VehicleInfo job={job} />
        <div className="text-right">
          <div className="font-extrabold">{peso(job.total)}</div>
          <div className={`text-xs font-bold ${job.payment_method === "gcash" ? "text-blue-700" : "text-green-700"}`}>
            {job.payment_method === "gcash" ? "GCash" : "Cash"}
          </div>
        </div>
      </div>
      <div className="border-t border-gray-100 pt-2 text-xs text-gray-600">
        {job.customer?.full_name} · {washerNames(job)} · paid {timeLabel(job.done_at)}
      </div>
    </CardShell>
  );
}
