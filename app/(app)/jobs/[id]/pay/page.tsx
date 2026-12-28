import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PaymentPanel } from "./payment-panel";
import { Card, Notice, PageHeader } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { asJobs, JOB_SELECT, washerNames } from "@/lib/jobs";
import { peso } from "@/lib/format";
import { isSimulationAllowed } from "@/lib/paymongo";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation";

export const metadata: Metadata = { title: "Payment" };

export default async function PayPage({ params }: PageProps<"/jobs/[id]/pay">) {
  await getCurrentUser();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();

  const supabase = await createClient();
  const { data, error } = await supabase.from("jobs").select(JOB_SELECT).eq("id", id).maybeSingle();
  if (error) throw new Error(`Couldn't load the job: ${error.message}`);
  const job = data ? asJobs([data])[0] : null;
  if (!job) notFound();
  // Paid already (for example by GCash on another tablet): back to the board.
  if (job.status === "done") redirect(`/home?paid=${job.payment_method ?? "cash"}`);

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <PageHeader
        title="Payment"
        subtitle={`${job.vehicle?.plate_number} · ${job.customer?.full_name} · ${job.washers.length > 1 ? "washers" : "washer"} ${washerNames(job)}`}
        actions={
          <Link href="/home" className="text-sm font-semibold text-gray-700 hover:underline">
            Back to job board
          </Link>
        }
      />
      {job.status !== "ongoing" ? (
        <Notice tone="warning">This job is not on-going, so it can&apos;t be paid.</Notice>
      ) : (
        <div className="flex flex-wrap items-start gap-5">
          <Card className="flex min-w-0 flex-[1_1_300px] flex-col gap-2 p-5">
            <h2 className="font-bold">Order</h2>
            {job.items.map((item, i) => (
              <div key={i} className="flex justify-between text-[15px]">
                <span>{item.description}</span>
                <span>{peso(item.charged_price)}</span>
              </div>
            ))}
            <div className="mt-2 flex justify-between border-t border-gray-200 pt-3 text-xl font-extrabold">
              <span>Total</span>
              <span>{peso(job.total)}</span>
            </div>
          </Card>
          <PaymentPanel jobId={job.id} total={job.total} testMode={isSimulationAllowed()} />
        </div>
      )}
    </div>
  );
}
