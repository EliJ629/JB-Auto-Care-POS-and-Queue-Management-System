"use client";

import { useActionState } from "react";
import { login } from "./actions";
import { PasswordInput } from "@/components/password-input";
import { Field, Notice, inputClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import type { ActionResult } from "@/lib/validation";

const initial: ActionResult = { ok: false };

export function LoginForm({ notice }: { notice?: string }) {
  const [state, action] = useActionState(login, initial);
  const errors = state.errors ?? {};

  return (
    <form action={action} className="flex w-full max-w-md flex-col gap-3.5 md:gap-5" noValidate>
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">Sign in to start your shift</h1>
        <p className="mt-1 text-sm text-gray-600 md:mt-2 md:text-[15px]">
          Every job and payment until you sign out is recorded under your name.
        </p>
      </div>

      {notice ? <Notice tone="warning">{notice}</Notice> : null}
      {state.message ? <Notice tone="error">{state.message}</Notice> : null}

      <Field label="Email" htmlFor="email" error={errors.email}>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          aria-invalid={Boolean(errors.email)}
          className={inputClass}
        />
      </Field>
      <Field label="Password" htmlFor="password" error={errors.password}>
        <PasswordInput
          id="password"
          name="password"
          autoComplete="current-password"
          required
          minLength={8}
          aria-invalid={Boolean(errors.password)}
          className={inputClass}
        />
      </Field>
      <Field
        label="Opening cash in drawer (PHP)"
        htmlFor="openingFloat"
        error={errors.openingFloat}
        hint="Only used when you start a new shift"
      >
        <input
          id="openingFloat"
          name="openingFloat"
          type="number"
          inputMode="decimal"
          min={0}
          max={100000}
          step="0.01"
          defaultValue="0"
          className={inputClass}
        />
      </Field>

      <SubmitButton className="h-12 text-base md:h-13" pendingLabel="Signing in...">
        Sign in and go on duty
      </SubmitButton>
      <p className="text-center text-xs text-gray-600 md:text-sm">Forgot your password? Ask the Admin to reset it.</p>
    </form>
  );
}
