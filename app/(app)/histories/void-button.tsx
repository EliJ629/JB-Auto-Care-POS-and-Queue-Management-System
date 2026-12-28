"use client";

import { useState, useTransition } from "react";
import { voidJob } from "./actions";
import { Modal } from "@/components/modal";
import { buttonClass, inputClass } from "@/components/ui";
import { peso } from "@/lib/format";

// Admin only. Opens a pop-up that shows the sale and asks for the reason.
export function VoidButton({ jobId, summary, total }: { jobId: string; summary: string; total: number }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function close() {
    if (pending) return;
    setOpen(false);
    setReason("");
    setError(null);
  }

  function onVoid() {
    if (reason.trim().length < 3) {
      setError("Give a short reason (at least 3 characters).");
      return;
    }
    startTransition(async () => {
      const res = await voidJob(jobId, reason);
      if (res.ok) {
        setOpen(false);
        setReason("");
        setError(null);
      } else {
        setError(res.message ?? "Couldn't void this sale.");
      }
    });
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="text-xs font-bold text-red-700 hover:underline">
        Void
      </button>
      <Modal open={open} onClose={close} title="Void this sale?">
        <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-900">
          <div className="font-bold">{summary}</div>
          <div>
            Amount: <b>{peso(total)}</b>
          </div>
        </div>
        <p className="text-sm text-gray-600">
          The sale stays in the records, marked void, and its payment is marked refunded. This is saved in the audit log.
        </p>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`void-${jobId}`} className="text-sm font-semibold text-gray-700">
            Reason (required)
          </label>
          <textarea
            id={`void-${jobId}`}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={200}
            rows={3}
            className={`${inputClass} h-auto py-2`}
            placeholder="Wrong amount entered"
          />
          {error ? (
            <p role="alert" className="text-xs font-semibold text-red-700">
              {error}
            </p>
          ) : null}
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={close} disabled={pending} className={`${buttonClass("outline")} flex-1`}>
            Keep the sale
          </button>
          <button type="button" onClick={onVoid} disabled={pending} className={`${buttonClass("primary")} flex-1`}>
            {pending ? "Voiding..." : "Void sale"}
          </button>
        </div>
      </Modal>
    </>
  );
}
