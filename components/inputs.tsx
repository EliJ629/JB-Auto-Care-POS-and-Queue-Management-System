"use client";

import type { FormEvent, InputHTMLAttributes } from "react";
import { cleanEmail, cleanMoney, cleanName, cleanPhone } from "@/lib/sanitize";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "onInput">;

// For forms that post straight to the server (no React state): the value is
// cleaned on every keystroke so letters can't get into a peso field, etc.
function filtered(clean: (v: string) => string) {
  return (e: FormEvent<HTMLInputElement>) => {
    const el = e.currentTarget;
    const next = clean(el.value);
    if (next !== el.value) el.value = next;
  };
}

export function MoneyInput(props: Props) {
  return <input {...props} type="text" inputMode="decimal" autoComplete="off" onInput={filtered(cleanMoney)} />;
}

export function NameInput(props: Props) {
  return <input {...props} type="text" autoComplete="off" maxLength={80} onInput={filtered(cleanName)} />;
}

export function PhoneInput(props: Props) {
  return <input {...props} type="text" inputMode="tel" autoComplete="off" maxLength={13} placeholder={props.placeholder ?? "09XXXXXXXXX"} onInput={filtered(cleanPhone)} />;
}

export function EmailInput(props: Props) {
  return <input {...props} type="email" inputMode="email" autoComplete="off" maxLength={254} onInput={filtered(cleanEmail)} />;
}
