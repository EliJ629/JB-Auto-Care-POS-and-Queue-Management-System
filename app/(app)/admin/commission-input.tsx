"use client";

import type { InputHTMLAttributes } from "react";

// Commission %: digits only, at most 3, from 1 to 100. Empty means none.
export function CommissionInput(props: Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "onInput">) {
  return (
    <input
      {...props}
      type="text"
      inputMode="numeric"
      maxLength={3}
      pattern="(100|[1-9][0-9]?)"
      title="A whole number from 1 to 100"
      onInput={(e) => {
        const el = e.currentTarget;
        el.value = el.value.replace(/\D/g, "").slice(0, 3);
      }}
    />
  );
}
