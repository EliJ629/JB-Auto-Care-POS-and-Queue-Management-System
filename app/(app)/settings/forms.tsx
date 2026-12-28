"use client";

import { useActionState } from "react";
import { changePassword, closeShift, saveDuty } from "./actions";
import { Field, Notice, inputClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { peso } from "@/lib/format";
import type { ActionResult } from "@/lib/validation";

const initial: ActionResult = { ok: false };

export function DutyForm({ staff, onDuty }: { staff: { id: string; full_name: string }[]; onDuty: string[] }) {
  const [state, action] = useActionState(saveDuty, initial);
  return (
    <form action={action} className="flex flex-col">
      {staff.length === 0 ? <p className="py-4 text-sm text-gray-600">No washers yet. The Admin adds them under Staff.</p> : null}
      {staff.map((s) => (
        <label key={s.id} className="flex h-12 items-center justify-between border-t border-gray-100 text-[15px] font-semibold">
          {s.full_name}
          <input type="checkbox" name="staff" value={s.id} defaultChecked={onDuty.includes(s.id)} className="h-5 w-5 accent-[#c8102e]" />
        </label>
      ))}
      {state.message ? <Notice tone={state.ok ? "success" : "error"}>{state.message}</Notice> : null}
      <SubmitButton variant="dark" className="mt-3">Save washers on duty</SubmitButton>
    </form>
  );
}

export function PasswordForm() {
  const [state, action] = useActionState(changePassword, initial);
  const errors = state.errors ?? {};
  return (
    <form action={action} className="flex flex-col gap-3">
      <Field label="Current password" htmlFor="currentPassword" error={errors.currentPassword}>
        <input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" className={inputClass} />
      </Field>
      <Field label="New password" htmlFor="newPassword" error={errors.newPassword} hint="At least 10 characters, with a letter and a number">
        <input id="newPassword" name="newPassword" type="password" autoComplete="new-password" minLength={10} className={inputClass} />
      </Field>
      <Field label="Confirm new password" htmlFor="confirmPassword" error={errors.confirmPassword}>
        <input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" className={inputClass} />
      </Field>
      {state.message ? <Notice tone={state.ok ? "success" : "error"}>{state.message}</Notice> : null}
      <SubmitButton variant="outline">Change password</SubmitButton>
    </form>
  );
}

export function CloseShiftForm({ expected }: { expected: number | null }) {
  const [state, action] = useActionState(closeShift, initial);
  const errors = state.errors ?? {};
  return (
    <form action={action} className="flex flex-col gap-3">
      {expected !== null ? (
        <p className="text-sm text-gray-600">
          Expected cash in drawer: <b className="text-gray-900">{peso(expected)}</b>
        </p>
      ) : null}
      <Field label="Cash counted in drawer (PHP)" htmlFor="cashCounted" error={errors.cashCounted}>
        <input id="cashCounted" name="cashCounted" type="number" inputMode="decimal" min={0} max={100000} step="0.01" required className={inputClass} />
      </Field>
      {state.message ? <Notice tone="error">{state.message}</Notice> : null}
      <SubmitButton variant="primary" pendingLabel="Closing...">Close shift and sign out</SubmitButton>
    </form>
  );
}
