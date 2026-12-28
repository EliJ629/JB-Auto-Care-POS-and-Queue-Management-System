"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { confirmPasswordChange, requestPasswordCode, saveDuty } from "./actions";
import { ConfirmForm } from "@/components/confirm-form";
import { PasswordInput } from "@/components/password-input";
import { SubmitButton } from "@/components/submit-button";
import { Field, Notice, buttonClass, inputClass } from "@/components/ui";
import { fieldErrors, newPasswordSchema, type ActionResult } from "@/lib/validation";

const initial: ActionResult = { ok: false };

export function DutyForm({ staff, onDuty }: { staff: { id: string; full_name: string }[]; onDuty: string[] }) {
  const [state, action] = useActionState(saveDuty, initial);
  const [checked, setChecked] = useState<Set<string>>(() => new Set(onDuty));
  const allRef = useRef<HTMLInputElement>(null);
  const allOn = staff.length > 0 && staff.every((s) => checked.has(s.id));
  const someOn = staff.some((s) => checked.has(s.id));

  // Select All shows a dash when only some washers are ticked.
  useEffect(() => {
    if (allRef.current) allRef.current.indeterminate = someOn && !allOn;
  }, [someOn, allOn]);

  function toggle(id: string) {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  // Ticking Select All ticks everyone; unticking it clears every box.
  function toggleAll() {
    setChecked(allOn ? new Set() : new Set(staff.map((s) => s.id)));
  }

  return (
    <ConfirmForm
      action={action}
      confirmTitle="Save washers on duty?"
      subjectLabel="Washers on duty"
      subject={`Today, ${new Date().toLocaleDateString("en-PH", { timeZone: "Asia/Manila", weekday: "long", month: "long", day: "numeric" })}`}
      className="flex flex-col"
    >
      {staff.length === 0 ? <p className="py-4 text-sm text-gray-600">No washers yet. The Admin adds them under Staff.</p> : null}
      {staff.length > 0 ? (
        <label className="flex h-12 cursor-pointer items-center justify-between rounded-lg bg-gray-50 px-2 text-[15px] font-bold">
          <span>
            Select all <span className="font-semibold text-gray-500">({checked.size} of {staff.length} ticked)</span>
          </span>
          <input ref={allRef} type="checkbox" checked={allOn} onChange={toggleAll} aria-label="Select all washers" className="h-5 w-5 accent-[#c8102e]" />
        </label>
      ) : null}
      {staff.map((s) => (
        <label key={s.id} className="flex h-12 cursor-pointer items-center justify-between border-t border-gray-100 px-2 text-[15px] font-semibold">
          {s.full_name}
          <input
            type="checkbox"
            name="staff"
            value={s.id}
            data-label={`${s.full_name} on duty`}
            checked={checked.has(s.id)}
            onChange={() => toggle(s.id)}
            className="h-5 w-5 accent-[#c8102e]"
          />
        </label>
      ))}
      {state.message ? <Notice tone={state.ok ? "success" : "error"}>{state.message}</Notice> : null}
      <SubmitButton variant="dark" className="mt-3">
        Save washers on duty
      </SubmitButton>
    </ConfirmForm>
  );
}

// Step 1: current and new password, then "Send code". Step 2: code from email.
export function PasswordForm({ email }: { email: string }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"details" | "code" | "done">("details");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ tone: "success" | "error" | "info"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function sendCode() {
    setMessage(null);
    const values = { currentPassword, newPassword, confirmPassword };
    const check = newPasswordSchema.safeParse(values);
    if (!check.success) {
      setErrors(fieldErrors(check.error));
      return;
    }
    setErrors({});
    startTransition(async () => {
      const res = await requestPasswordCode(values);
      setErrors(res.errors ?? {});
      if (res.ok) {
        setStep("code");
        setMessage({ tone: "info", text: res.message ?? "Code sent." });
      } else if (res.message) {
        setMessage({ tone: "error", text: res.message });
      }
    });
  }

  function confirm() {
    setMessage(null);
    startTransition(async () => {
      const res = await confirmPasswordChange({ currentPassword, newPassword, confirmPassword, code });
      setErrors(res.errors ?? {});
      if (res.ok) {
        setStep("done");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setCode("");
        setMessage({ tone: "success", text: res.message ?? "Password changed." });
      } else if (res.message) {
        setMessage({ tone: "error", text: res.message });
      }
    });
  }

  if (step === "done") {
    return (
      <div className="flex flex-col gap-3">
        <Notice tone="success">{message?.text ?? "Password changed."}</Notice>
        <button type="button" onClick={() => { setStep("details"); setMessage(null); }} className={buttonClass("outline")}>
          Change it again
        </button>
      </div>
    );
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (step === "details") sendCode();
        else confirm();
      }}
      className="flex flex-col gap-3"
    >
      <p className="text-sm text-gray-600">A code will be sent to {email} to confirm the change.</p>
      <Field label="Current password" htmlFor="currentPassword" error={errors.currentPassword}>
        <PasswordInput id="currentPassword" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} disabled={step === "code"} autoComplete="current-password" className={inputClass} />
      </Field>
      <Field label="New password" htmlFor="newPassword" error={errors.newPassword} hint="At least 10 characters, with a letter and a number">
        <PasswordInput id="newPassword" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} disabled={step === "code"} autoComplete="new-password" className={inputClass} />
      </Field>
      <Field label="Confirm new password" htmlFor="confirmPassword" error={errors.confirmPassword}>
        <PasswordInput id="confirmPassword" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} disabled={step === "code"} autoComplete="new-password" className={inputClass} />
      </Field>

      {step === "code" ? (
        <Field label="Code from your email" htmlFor="code" error={errors.code}>
          <input
            id="code"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 10))}
            inputMode="numeric"
            autoComplete="one-time-code"
            className={`${inputClass} text-center text-xl font-bold tracking-[0.4em]`}
            placeholder="123456"
          />
        </Field>
      ) : null}

      {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}

      {step === "details" ? (
        <button type="submit" disabled={pending} className={buttonClass("outline")}>
          {pending ? "Sending code..." : "Send code to my email"}
        </button>
      ) : (
        <div className="flex flex-col gap-2">
          <button type="submit" disabled={pending} className={buttonClass("dark")}>
            {pending ? "Checking..." : "Confirm and change password"}
          </button>
          <div className="flex justify-between text-sm">
            <button type="button" disabled={pending} onClick={() => { setStep("details"); setCode(""); setMessage(null); }} className="font-semibold text-gray-700 hover:underline">
              Edit passwords
            </button>
            <button type="button" disabled={pending} onClick={sendCode} className="font-semibold text-brand hover:underline">
              Send a new code
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
