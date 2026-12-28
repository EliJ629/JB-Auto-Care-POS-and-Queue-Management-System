"use client";

import { cleanMoney } from "@/lib/sanitize";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createGcashQr, isJobPaid, payCash, simulateGcashPayment } from "./actions";
import { Card, Field, Notice, buttonClass, inputClass } from "@/components/ui";
import { peso } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";

export function PaymentPanel({ jobId, total, testMode }: { jobId: string; total: number; testMode: boolean }) {
  const router = useRouter();
  const [method, setMethod] = useState<"cash" | "gcash">("cash");
  const [cash, setCash] = useState("");
  const [qr, setQr] = useState<string | null>(null);
  const [paid, setPaid] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const cashNumber = Number(cash);
  const change = Number.isFinite(cashNumber) ? cashNumber - total : -1;

  // While a QR is showing, wait for the payment: a live update from the
  // database, with a check every 4 seconds as a backup.
  useEffect(() => {
    if (!qr || paid) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`job-${jobId}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "jobs", filter: `id=eq.${jobId}` }, (payload) => {
        if ((payload.new as { status?: string }).status === "done") setPaid(true);
      })
      .subscribe();
    const timer = setInterval(async () => {
      if (await isJobPaid(jobId)) setPaid(true);
    }, 4000);
    return () => {
      clearInterval(timer);
      supabase.removeChannel(channel);
    };
  }, [qr, paid, jobId]);

  // Close the payment screen by itself once paid.
  useEffect(() => {
    if (!paid) return;
    const t = setTimeout(() => {
      router.push("/home");
      router.refresh();
    }, 1500);
    return () => clearTimeout(t);
  }, [paid, router]);

  function confirmCash() {
    setError(null);
    if (!(cashNumber >= total)) {
      setError("Cash received must be at least the total.");
      return;
    }
    startTransition(async () => {
      const res = await payCash({ jobId, cashReceived: cash });
      if (res.ok) setPaid(true);
      else setError(res.message ?? res.errors?.cashReceived ?? "Payment failed.");
    });
  }

  function showQr() {
    setError(null);
    startTransition(async () => {
      const res = await createGcashQr(jobId);
      if (res.ok && res.imageUrl) setQr(res.imageUrl);
      else setError(res.message ?? "Couldn't create the QR code.");
    });
  }

  function simulate() {
    setError(null);
    startTransition(async () => {
      const res = await simulateGcashPayment(jobId);
      if (res.ok) setPaid(true);
      else setError(res.message ?? "Simulation failed.");
    });
  }

  if (paid) {
    return (
      <Card className="flex flex-[1_1_320px] flex-col items-center gap-3 p-8 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-3xl text-green-700" aria-hidden="true">
          ✓
        </div>
        <h2 className="text-2xl font-extrabold">Paid</h2>
        <p className="text-gray-600">Saved under {method === "gcash" ? "GCash" : "Cash"}. Returning to the job board...</p>
      </Card>
    );
  }

  return (
    <Card className="flex min-w-0 flex-[1_1_320px] flex-col gap-4 p-5">
      <div role="radiogroup" aria-label="Payment method" className="grid grid-cols-2 gap-2">
        {(["cash", "gcash"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={method === m}
            onClick={() => {
              setMethod(m);
              setError(null);
            }}
            className={`h-13 rounded-xl text-base font-bold ${
              method === m ? (m === "gcash" ? "border-2 border-blue-600 bg-blue-50 text-blue-800" : "border-2 border-gray-900 bg-gray-50") : "border border-gray-300 bg-white"
            }`}
          >
            {m === "cash" ? "Cash" : "GCash / QR Ph"}
          </button>
        ))}
      </div>

      {method === "cash" ? (
        <>
          <Field label="Cash received (PHP)" htmlFor="cash">
            <input id="cash" type="text" inputMode="decimal" autoComplete="off" value={cash} onChange={(e) => setCash(cleanMoney(e.target.value))} aria-invalid={cash !== "" && Number(cash) < total} className={`${inputClass} h-13 text-xl font-bold`} />
          </Field>
          <div className="flex justify-between text-lg">
            <span className="text-gray-600">Change</span>
            <span className="font-extrabold">{change >= 0 ? peso(change) : "-"}</span>
          </div>
          <button type="button" onClick={confirmCash} disabled={pending} className={`${buttonClass("green")} h-13 text-base`}>
            {pending ? "Saving..." : `Confirm cash payment of ${peso(total)}`}
          </button>
        </>
      ) : qr ? (
        <div className="flex flex-col items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- PayMongo returns the QR as a data URI */}
          <img src={qr} alt={`QR code for ${peso(total)}`} width={240} height={240} className="rounded-lg border border-gray-200" />
          <div className="text-2xl font-extrabold">{peso(total)}</div>
          <p className="font-semibold">Scan with GCash, Maya or any bank app</p>
          <p className="flex items-center gap-2 text-sm text-gray-600">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-amber-500" aria-hidden="true" />
            Waiting for payment. The code expires in 30 minutes.
          </p>
          <div className="flex w-full gap-2">
            <button type="button" onClick={showQr} disabled={pending} className={`${buttonClass("outline")} flex-1`}>
              New QR code
            </button>
            <button type="button" onClick={() => setMethod("cash")} className={`${buttonClass("outline")} flex-1`}>
              Switch to cash
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={showQr} disabled={pending} className={`${buttonClass("blue")} h-13 text-base`}>
          {pending ? "Creating QR..." : `Show QR code for ${peso(total)}`}
        </button>
      )}

      {method === "gcash" && testMode ? (
        <button type="button" onClick={simulate} disabled={pending} className="h-11 rounded-xl bg-amber-100 text-sm font-bold text-amber-900">
          Test mode: simulate GCash payment
        </button>
      ) : null}

      {error ? <Notice tone="error">{error}</Notice> : null}
    </Card>
  );
}
