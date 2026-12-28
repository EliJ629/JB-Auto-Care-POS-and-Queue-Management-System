"use client";

import { useActionState, useState, type FormEvent } from "react";
import { login } from "./actions";
import { EmailInput, MoneyInput } from "@/components/inputs";
import { PasswordInput } from "@/components/password-input";
import { Field, Notice, inputClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { fieldErrors, loginSchema, type ActionResult } from "@/lib/validation";

const initial: ActionResult = { ok: false };

export function LoginForm({ notice }: { notice?: string }) {
  const [state, action] = useActionState(login, initial);
  // Checks done in the browser before sending, so simple mistakes show at once.
  const [local, setLocal] = useState<Record<string, string> | null>(null);
  const errors = local ?? state.errors ?? {};
  const message = local ? null : state.message;
  // An error of " " marks the field red without its own text (wrong email or
  // password: the message above the form explains it).
  const text = (key: string) => errors[key]?.trim() || undefined;

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    const form = new FormData(e.currentTarget);
    const check = loginSchema.safeParse({
      email: form.get("email") ?? "",
      password: form.get("password") ?? "",
      openingFloat: form.get("openingFloat") || 0,
    });
    if (!check.success) {
      e.preventDefault();
      setLocal(fieldErrors(check.error));
      return;
    }
    setLocal(null);
  }

  // Clear a field's warning as soon as it is edited.
  function clear(key: string) {
    if (local?.[key]) {
      const next = { ...local };
      delete next[key];
      setLocal(Object.keys(next).length ? next : null);
    }
  }

  return (
    <form action={action} onSubmit={onSubmit} className="flex w-full max-w-md flex-col gap-3.5 md:gap-5" noValidate>
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">Sign in to start your shift</h1>
        <p className="mt-1 text-sm text-gray-600 md:mt-2 md:text-[15px]">
          Every job and payment until you sign out is recorded under your name.
        </p>
      </div>

      {notice ? <Notice tone="warning">{notice}</Notice> : null}
      {message ? <Notice tone="error">{message}</Notice> : null}

      <Field label="Email" htmlFor="email" error={text("email")}>
        <EmailInput
          id="email"
          name="email"
          key={`email-${state.values?.email ?? ""}`}
          defaultValue={state.values?.email ?? ""}
          autoComplete="username"
          placeholder="juan@gmail.com"
          onChange={() => clear("email")}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={text("email") ? "email-error" : undefined}
          className={inputClass}
        />
      </Field>
      <Field label="Password" htmlFor="password" error={text("password")}>
        <PasswordInput
          id="password"
          name="password"
          autoComplete="current-password"
          onChange={() => clear("password")}
          aria-invalid={Boolean(errors.password)}
          aria-describedby={text("password") ? "password-error" : undefined}
          className={inputClass}
        />
      </Field>
      <Field
        label="Opening cash in drawer (PHP)"
        htmlFor="openingFloat"
        error={text("openingFloat")}
        hint="Only used when you start a new shift"
      >
        <MoneyInput
          id="openingFloat"
          name="openingFloat"
          key={`float-${state.values?.openingFloat ?? "0"}`}
          defaultValue={state.values?.openingFloat ?? "0"}
          onChange={() => clear("openingFloat")}
          aria-invalid={Boolean(errors.openingFloat)}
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
