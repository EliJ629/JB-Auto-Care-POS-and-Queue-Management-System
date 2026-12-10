"use client";

import { useState, useTransition } from "react";
import { voidJob } from "./actions";

export function VoidButton({ jobId }: { jobId: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onVoid() {
    const reason = window.prompt("Reason for voiding this sale (required):");
    if (reason === null) return;
    startTransition(async () => {
      const res = await voidJob(jobId, reason);
      setError(res.ok ? null : res.message ?? "Couldn't void this sale.");
    });
  }

  return (
    <span className="inline-flex flex-col items-end">
      <button type="button" onClick={onVoid} disabled={pending} className="text-xs font-bold text-red-700 hover:underline disabled:opacity-60">
        {pending ? "Voiding..." : "Void"}
      </button>
      {error ? (
        <span role="alert" className="text-xs text-red-700">
          {error}
        </span>
      ) : null}
    </span>
  );
}
