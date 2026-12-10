"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { cancelJob, startJob } from "./actions";
import { buttonClass } from "@/components/ui";

// The only buttons on a card are the next allowed step, plus Cancel.
export function JobActions({ jobId, status }: { jobId: string; status: "queued" | "ongoing" }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onStart() {
    setError(null);
    startTransition(async () => {
      const res = await startJob(jobId);
      if (!res.ok) setError(res.message ?? "Could not start the job.");
    });
  }

  function onCancel() {
    const reason = window.prompt("Why is this job being cancelled? (for example: customer left)");
    if (reason === null) return;
    setError(null);
    startTransition(async () => {
      const res = await cancelJob(jobId, reason);
      if (!res.ok) setError(res.message ?? "Could not cancel the job.");
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        {status === "queued" ? (
          <button type="button" onClick={onStart} disabled={pending} className={`${buttonClass("blue")} flex-1`}>
            {pending ? "Starting..." : "Start"}
          </button>
        ) : (
          <Link href={`/jobs/${jobId}/pay`} className={`${buttonClass("green")} flex-1`}>
            Done and pay
          </Link>
        )}
        <button type="button" onClick={onCancel} disabled={pending} className={buttonClass("outline")}>
          Cancel
        </button>
      </div>
      {error ? (
        <p role="alert" className="text-xs font-semibold text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
