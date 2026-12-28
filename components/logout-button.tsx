"use client";

import { useActionState, useState, useTransition } from "react";
import { closeShiftAndLogOut, getShiftSummary, type ShiftSummary } from "@/app/(app)/shift-actions";
import { Modal } from "@/components/modal";
import { SubmitButton } from "@/components/submit-button";
import { Notice, buttonClass } from "@/components/ui";
import { peso } from "@/lib/format";
import type { ActionResult } from "@/lib/validation";

const initial: ActionResult = { ok: false };

function LogoutIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
    </svg>
  );
}

// "Log out" opens a pop-up. With an open shift it asks for the counted
// drawer cash and closes the shift first.
export function LogoutButton({ variant }: { variant: "sidebar" | "tab" }) {
  const [open, setOpen] = useState(false);
  const [summary, setSummary] = useState<ShiftSummary | null>(null);
  const [loading, startLoading] = useTransition();
  const [state, action] = useActionState(closeShiftAndLogOut, initial);

  function openDialog() {
    setOpen(true);
    setSummary(null);
    startLoading(async () => setSummary(await getShiftSummary()));
  }


  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        className={
          variant === "sidebar"
            ? "flex h-11 w-full items-center gap-3 rounded-xl px-3 text-[15px] font-semibold text-gray-300 hover:bg-white/10"
            : "flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-semibold text-gray-500"
        }
      >
        <LogoutIcon />
        Log out
      </button>

      <Modal open={open} onClose={() => setOpen(false)} title={summary?.hasShift === false ? "Log out?" : "Close shift and log out"}>
        {loading || !summary ? (
          <p className="py-6 text-center text-sm text-gray-600">Loading your shift...</p>
        ) : !summary.hasShift ? (
          <form action={action} className="flex flex-col gap-3">
            <p className="text-sm text-gray-600">You have no open shift.</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setOpen(false)} className={`${buttonClass("outline")} flex-1`}>
                Stay
              </button>
              <SubmitButton className="flex-1" pendingLabel="Logging out...">
                Log out
              </SubmitButton>
            </div>
          </form>
        ) : (
          <form action={action} className="flex flex-col gap-3">
            <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 rounded-xl bg-gray-50 px-4 py-3 text-sm">
              <dt className="text-gray-600">Opening cash</dt>
              <dd className="text-right">{peso(summary.openingFloat)}</dd>
              <dt className="text-gray-600">Cash sales</dt>
              <dd className="text-right">{peso(summary.cashSales)}</dd>
              <dt className="text-gray-600">GCash sales</dt>
              <dd className="text-right">{peso(summary.gcashSales)}</dd>
              <dt className="border-t border-gray-200 pt-1 font-bold">Expected cash in drawer</dt>
              <dd className="border-t border-gray-200 pt-1 text-right font-extrabold">{peso(summary.expectedCash)}</dd>
            </dl>
            {summary.openJobs > 0 ? (
              <Notice tone="warning">
                {summary.openJobs} car{summary.openJobs === 1 ? " is" : "s are"} still on the board. The next manager will see them.
              </Notice>
            ) : null}
            {state.message ? <Notice tone="error">{state.message}</Notice> : null}
            <div className="flex gap-2">
              <button type="button" onClick={() => setOpen(false)} className={`${buttonClass("outline")} flex-1`}>
                Cancel
              </button>
              <SubmitButton className="flex-1" pendingLabel="Closing...">
                Close shift and log out
              </SubmitButton>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
