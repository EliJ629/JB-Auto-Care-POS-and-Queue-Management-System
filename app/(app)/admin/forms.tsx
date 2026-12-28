"use client";

import { useActionState } from "react";
import { addStaff, createAccount, resetPassword } from "./actions";
import { CommissionInput } from "./commission-input";
import { ConfirmForm } from "@/components/confirm-form";
import { EmailInput, NameInput, PhoneInput } from "@/components/inputs";
import { PasswordInput } from "@/components/password-input";
import { Field, Notice, inputClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import type { ActionResult } from "@/lib/validation";

const initial: ActionResult = { ok: false };

export function AddStaffForm() {
  const [state, action] = useActionState(addStaff, initial);
  const errors = state.errors ?? {};
  return (
    <ConfirmForm action={action} mode="create" confirmTitle="Add this washer?" confirmLabel="Yes, add" subjectLabel="Washer" subjectFrom="Full name" className="grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1.4fr_1fr_auto] sm:items-end">
      <Field label="Full name" htmlFor="fullName" error={errors.fullName}>
        <NameInput id="fullName" name="fullName" data-label="Full name" required className={inputClass} />
      </Field>
      <Field label="Mobile (optional)" htmlFor="phone" error={errors.phone}>
        <PhoneInput id="phone" name="phone" data-label="Mobile" className={inputClass} />
      </Field>
      <Field label="Commission % (optional)" htmlFor="commissionRate" error={errors.commissionRate} hint="1 to 100">
        <CommissionInput id="commissionRate" name="commissionRate" data-label="Commission %" className={inputClass} />
      </Field>
      <SubmitButton variant="dark">Add washer</SubmitButton>
      {state.message ? (
        <div className="sm:col-span-4">
          <Notice tone={state.ok ? "success" : "error"}>{state.message}</Notice>
        </div>
      ) : null}
    </ConfirmForm>
  );
}

export function CreateAccountForm() {
  const [state, action] = useActionState(createAccount, initial);
  const errors = state.errors ?? {};
  return (
    <ConfirmForm action={action} mode="create" confirmTitle="Create this account?" confirmLabel="Yes, create" subjectLabel="Account" subjectFrom="Email" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <Field label="Full name" htmlFor="acc-name" error={errors.fullName}>
        <NameInput id="acc-name" name="fullName" data-label="Full name" required className={inputClass} />
      </Field>
      <Field label="Email (used to sign in)" htmlFor="acc-email" error={errors.email}>
        <EmailInput id="acc-email" name="email" data-label="Email" required className={inputClass} />
      </Field>
      <Field label="Role" htmlFor="acc-role" error={errors.role}>
        <select id="acc-role" name="role" data-label="Role" defaultValue="manager" className={inputClass}>
          <option value="manager">Car Wash Manager</option>
          <option value="admin">Admin</option>
        </select>
      </Field>
      <Field label="Temporary password" htmlFor="acc-password" error={errors.password} hint="At least 10 characters, with a letter and a number">
        <PasswordInput id="acc-password" name="password" data-label="Temporary password" data-secret="" autoComplete="new-password" minLength={10} required className={inputClass} />
      </Field>
      {state.message ? (
        <div className="sm:col-span-2">
          <Notice tone={state.ok ? "success" : "error"}>{state.message}</Notice>
        </div>
      ) : null}
      <div className="sm:col-span-2">
        <SubmitButton variant="dark">Create account</SubmitButton>
      </div>
    </ConfirmForm>
  );
}

export function ResetPasswordForm({ userId, name }: { userId: string; name: string }) {
  const [state, action] = useActionState(resetPassword, initial);
  return (
    <ConfirmForm action={action} mode="create" confirmTitle={`Reset ${name}'s password?`} confirmLabel="Yes, reset" danger subjectLabel="Password for" subject={name} className="flex flex-col gap-1.5">
      <input type="hidden" name="id" value={userId} />
      <div className="flex gap-2">
        <label htmlFor={`pw-${userId}`} className="sr-only">
          New password for {name}
        </label>
        <div className="flex-1">
          <PasswordInput id={`pw-${userId}`} name="password" data-label={`New password for ${name}`} autoComplete="new-password" minLength={10} placeholder="New password" className={`${inputClass} h-9 text-sm`} />
        </div>
        <SubmitButton variant="outline" className="h-9 px-3 text-xs" pendingLabel="...">
          Reset
        </SubmitButton>
      </div>
      {state.message ? <p role="status" className={`text-xs font-semibold ${state.ok ? "text-green-700" : "text-red-700"}`}>{state.message}</p> : null}
    </ConfirmForm>
  );
}
