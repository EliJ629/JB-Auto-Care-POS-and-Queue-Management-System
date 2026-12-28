"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { cancelJob, startJob } from "./actions";
import { Modal } from "@/components/modal";
import { buttonClass, inputClass } from "@/components/ui";
import { CANCEL_LIMIT_MINUTES, CANCEL_REASONS } from "@/lib/cancel";
import { cleanText } from "@/lib/sanitize";

// Minutes since a time, refreshed every 15 seconds so the 10-minute cancel
// limit takes effect without reloading the page.
function useMinutesSince(iso: string | null): number {
  const calc = () => (iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 60000) : 0);
  const [minutes, setMinutes] = useState(calc);
  useEffect(() => {
    const t = setInterval(() => setMinutes(calc()), 15000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [iso]);
  return minutes;
}

// The only buttons on a card are the next allowed step, plus Cancel.
export function JobActions({
  jobId,
  status,
  plate,
  startedAt,
  startBlockedBy = null,
}: {
  jobId: string;
  status: "queued" | "ongoing";
  plate: string;
  startedAt: string | null;
  startBlockedBy?: string | null;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [choice, setChoice] = useState("");
  const [other, setOther] = useState("");

  // A car that has been washed for 10 minutes or more can't be cancelled.
  const washedMinutes = useMinutesSince(status === "ongoing" ? startedAt : null);
  const cancelLocked = status === "ongoing" && washedMinutes >= CANCEL_LIMIT_MINUTES;

  function onStart() {
    setError(null);
    startTransition(async () => {
      const res = await startJob(jobId);
      if (!res.ok) setError(res.message ?? "Could not start the job.");
    });
  }

  function openCancel() {
    setError(null);
    setChoice("");
    setOther("");
    setCancelOpen(true);
  }

  function onCancel() {
    if (!choice) {
      setError("Choose a reason.");
      return;
    }
    if (choice === "Other" && other.trim().length < 3) {
      setError("Type the reason (at least 3 characters).");
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await cancelJob(jobId, choice, choice === "Other" ? other : "");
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
        {!cancelLocked ? (
          <button type="button" onClick={openCancel} disabled={pending} className={buttonClass("outline")}>
            Cancel
          </button>
        ) : null}
      </div>
      {status === "queued" && startBlockedBy ? <p className="text-xs font-semibold text-amber-800">{startBlockedBy}. Start this car when they finish.</p> : null}
      {cancelLocked ? (
        <p className="text-xs text-gray-600">Washing for {CANCEL_LIMIT_MINUTES}+ minutes, so this car can no longer be cancelled.</p>
      ) : null}

      <Modal open={cancelOpen} onClose={() => (pending ? undefined : setCancelOpen(false))} title={`Cancel ${plate}?`}>
        <div className="rounded-xl bg-gray-50 px-3 py-2 text-sm">
          Job for plate <b>{plate}</b>, {status === "ongoing" ? `washing for ${washedMinutes} min` : "waiting in the Queue"}.
          {status === "ongoing" ? ` Cancelling is allowed only in the first ${CANCEL_LIMIT_MINUTES} minutes.` : null}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`cancel-reason-${jobId}`} className="text-sm font-semibold text-gray-700">
            Reason
          </label>
          <select
            id={`cancel-reason-${jobId}`}
            value={choice}
            onChange={(e) => {
              setChoice(e.target.value);
              setError(null);
            }}
            className={inputClass}
          >
            <option value="" disabled>
              Choose a reason
            </option>
            {CANCEL_REASONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
        {choice === "Other" ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`cancel-other-${jobId}`} className="text-sm font-semibold text-gray-700">
              Type the reason
            </label>
            <textarea
              id={`cancel-other-${jobId}`}
              value={other}
              onChange={(e) => setOther(cleanText(e.target.value, 200))}
              maxLength={200}
              rows={3}
              autoFocus
              className={`${inputClass} h-auto py-2`}
            />
            <span className="text-right text-xs text-gray-500">{other.length}/200</span>
          </div>
        ) : null}
        {error ? (
          <p role="alert" className="text-xs font-semibold text-red-700">
            {error}
          </p>
        ) : null}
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
