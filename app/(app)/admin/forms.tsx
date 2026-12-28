"use client";

import { useActionState } from "react";
import { addStaff, createAccount, resetPassword } from "./actions";
import { Field, Notice, inputClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import type { ActionResult } from "@/lib/validation";

const initial: ActionResult = { ok: false };

export function AddStaffForm() {
  const [state, action] = useActionState(addStaff, initial);
  const errors = state.errors ?? {};
  return (
    <form action={action} className="grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1.4fr_1fr_auto] sm:items-end">
      <Field label="Full name" htmlFor="fullName" error={errors.fullName}>
        <input id="fullName" name="fullName" maxLength={80} required className={inputClass} />
      </Field>
      <Field label="Mobile (optional)" htmlFor="phone" error={errors.phone}>
        <input id="phone" name="phone" inputMode="tel" maxLength={13} className={inputClass} placeholder="09XXXXXXXXX" />
      </Field>
      <Field label="Commission %" htmlFor="commissionRate" error={errors.commissionRate}>
        <input id="commissionRate" name="commissionRate" type="number" min={0} max={100} step="0.5" className={inputClass} />
      </Field>
      <SubmitButton variant="dark">Add washer</SubmitButton>
      {state.message ? (
        <div className="sm:col-span-4">
          <Notice tone={state.ok ? "success" : "error"}>{state.message}</Notice>
        </div>
      ) : null}
    </form>
  );
}

export function CreateAccountForm() {
  const [state, action] = useActionState(createAccount, initial);
  const errors = state.errors ?? {};
  return (
    <form action={action} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <Field label="Full name" htmlFor="acc-name" error={errors.fullName}>
        <input id="acc-name" name="fullName" maxLength={80} required className={inputClass} />
      </Field>
      <Field label="Email (used to sign in)" htmlFor="acc-email" error={errors.email}>
        <input id="acc-email" name="email" type="email" autoComplete="off" required className={inputClass} />
      </Field>
      <Field label="Role" htmlFor="acc-role" error={errors.role}>
        <select id="acc-role" name="role" defaultValue="manager" className={inputClass}>
          <option value="manager">Car Wash Manager</option>
          <option value="admin">Admin</option>
        </select>
      </Field>
      <Field label="Temporary password" htmlFor="acc-password" error={errors.password} hint="At least 10 characters, with a letter and a number">
        <input id="acc-password" name="password" type="password" autoComplete="new-password" minLength={10} required className={inputClass} />
      </Field>
      {state.message ? (
        <div className="sm:col-span-2">
          <Notice tone={state.ok ? "success" : "error"}>{state.message}</Notice>
        </div>
      ) : null}
      <div className="sm:col-span-2">
        <SubmitButton variant="dark">Create account</SubmitButton>
      </div>
    </form>
  );
}

export function ResetPasswordForm({ userId, name }: { userId: string; name: string }) {
  const [state, action] = useActionState(resetPassword, initial);
  return (
    <form action={action} className="flex flex-col gap-1.5">
      <input type="hidden" name="id" value={userId} />
      <div className="flex gap-2">
        <label htmlFor={`pw-${userId}`} className="sr-only">
          New password for {name}
        </label>
        <input id={`pw-${userId}`} name="password" type="password" autoComplete="new-password" minLength={10} placeholder="New password" className={`${inputClass} h-9 text-sm`} />
        <SubmitButton variant="outline" className="h-9 px-3 text-xs" pendingLabel="...">
          Reset
        </SubmitButton>
      </div>
      {state.message ? <p role="status" className={`text-xs font-semibold ${state.ok ? "text-green-700" : "text-red-700"}`}>{state.message}</p> : null}
    </form>
  );
}
