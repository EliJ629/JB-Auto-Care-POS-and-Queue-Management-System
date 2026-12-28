"use client";

import { useFormStatus } from "react-dom";
import { buttonClass } from "@/components/ui";

// A submit button that disables itself while the form is sending,
// so a double tap can't submit twice.
export function SubmitButton({
  children,
  variant = "primary",
  className = "",
  pendingLabel = "Saving...",
}: {
  children: React.ReactNode;
  variant?: Parameters<typeof buttonClass>[0];
  className?: string;
  pendingLabel?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={`${buttonClass(variant)} ${className}`}>
      {pending ? pendingLabel : children}
    </button>
  );
}
