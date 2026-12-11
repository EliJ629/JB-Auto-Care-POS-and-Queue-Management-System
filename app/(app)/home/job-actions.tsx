"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { cancelJob, startJob } from "./actions";
import { Modal } from "@/components/modal";
import { buttonClass, inputClass } from "@/components/ui";

// The only buttons on a card are the next allowed step, plus Cancel.
export function JobActions({
  jobId,
  status,
  plate,
  startBlockedBy = null,
}: {
  jobId: string;
  status: "queued" | "ongoing";
  plate: string;
  startBlockedBy?: string | null;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState("");

  function onStart() {
    setError(null);
    startTransition(async () => {
      const res = await startJob(jobId);
      if (!res.ok) setError(res.message ?? "Could not start the job.");
    });
  }

  function onCancel() {
    if (reason.trim().length < 3) {
      setError("Give a short reason (at least 3 characters).");
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await cancelJob(jobId, reason);
      if (res.ok) setCancelOpen(false);
      else setError(res.message ?? "Could not cancel the job.");
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        {status === "queued" ? (
          <button
            type="button"
            onClick={onStart}
            disabled={pending || Boolean(startBlockedBy)}
            title={startBlockedBy ?? undefined}
            className={`${buttonClass("blue")} flex-1 disabled:cursor-not-allowed disabled:opacity-40`}
          >
            {pending ? "Starting..." : "Start"}
          </button>
        ) : (
          <Link href={`/jobs/${jobId}/pay`} className={`${buttonClass("green")} flex-1`}>
            Done and pay
          </Link>
        )}
        <button type="button" onClick={() => { setError(null); setCancelOpen(true); }} disabled={pending} className={buttonClass("outline")}>
          Cancel
        </button>
      </div>
      {status === "queued" && startBlockedBy ? <p className="text-xs font-semibold text-amber-800">{startBlockedBy}. Start this car when they finish.</p> : null}
      <Modal open={cancelOpen} onClose={() => (pending ? undefined : setCancelOpen(false))} title={`Cancel ${plate}?`}>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`cancel-${jobId}`} className="text-sm font-semibold text-gray-700">
            Reason (required)
          </label>
          <textarea
            id={`cancel-${jobId}`}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={200}
            rows={3}
            className={`${inputClass} h-auto py-2`}
            placeholder="Customer left"
          />
          {error ? (
            <p role="alert" className="text-xs font-semibold text-red-700">
              {error}
            </p>
          ) : null}
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setCancelOpen(false)} disabled={pending} className={`${buttonClass("outline")} flex-1`}>
            Keep the job
          </button>
          <button type="button" onClick={onCancel} disabled={pending} className={`${buttonClass("primary")} flex-1`}>
            {pending ? "Cancelling..." : "Cancel job"}
          </button>
        </div>
      </Modal>
      {error && !cancelOpen ? (
        <p role="alert" className="text-xs font-semibold text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
