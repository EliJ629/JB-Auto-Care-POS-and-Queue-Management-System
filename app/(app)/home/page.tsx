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

export default async function HomePage() {
  const user = await getCurrentUser();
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
            doneToday.slice(0, 8).map((job) => (
              <article key={job.id} className="flex items-center justify-between rounded-xl bg-white px-4 py-3 shadow-sm">
                <div>
                  <div className="font-extrabold tracking-wide">{job.vehicle?.plate_number}</div>
                  <div className="text-sm text-gray-600">
                    {job.vehicle?.model ?? job.vehicle_type?.name} · {washerNames(job)} · {timeLabel(job.done_at)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-bold">{peso(job.total)}</div>
                  <div className={`text-xs font-bold ${job.payment_method === "gcash" ? "text-blue-700" : "text-green-700"}`}>
                    {job.payment_method === "gcash" ? "GCash" : "Cash"}
                  </div>
                </div>
              </article>
            ))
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

function ActiveCard({ job, busy }: { job: JobRow; busy: Map<string, string> }) {
  const queued = job.status === "queued";
  // A queued car can't start while one of its washers is busy on another car.
  const busyNames = queued ? job.washers.map((w) => w.staff).filter((w) => w && busy.has(w.id)).map((w) => w!.full_name.split(" ")[0]) : [];
  const minutes = minutesSince(queued ? job.queued_at ?? job.created_at : job.started_at);
  return (
    <article className="flex flex-col gap-2 rounded-xl bg-white p-3.5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="text-lg font-extrabold tracking-wider">{job.vehicle?.plate_number}</span>
        <Badge tone={queued ? "amber" : "blue"}>
          {queued ? `waiting ${minutes} min` : `${washerNames(job, true)} · ${minutes} min`}
        </Badge>
      </div>
      <div className="text-sm text-gray-600">
        {[job.vehicle?.model, job.vehicle_type?.name, job.customer?.full_name].filter(Boolean).join(" · ")}
      </div>
      <div className="text-sm">
        {job.items.map((i) => i.description).join(" + ")} · <b>{peso(job.total)}</b>
      </div>
      {queued ? <div className="text-xs text-gray-600">Washer{job.washers.length > 1 ? "s" : ""}: {washerNames(job)}</div> : null}
      <JobActions
        jobId={job.id}
        plate={job.vehicle?.plate_number ?? "this car"}
        status={queued ? "queued" : "ongoing"}
        startBlockedBy={busyNames.length ? `${busyNames.join(", ")} ${busyNames.length > 1 ? "are" : "is"} still busy on another car` : null}
      />
    </article>
  );
}
