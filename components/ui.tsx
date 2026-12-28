import Link from "next/link";
import type { ReactNode } from "react";

// Small shared building blocks so every screen looks the same.

export const inputClass =
  "h-11 w-full rounded-xl border border-gray-300 bg-white px-3 text-[15px] outline-none focus:border-gray-900 disabled:bg-gray-100 aria-[invalid=true]:border-red-600 aria-[invalid=true]:bg-red-50/40";

export function buttonClass(variant: "primary" | "dark" | "outline" | "blue" | "green" | "ghost" = "primary") {
  const base =
    "inline-flex h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-60";
  const styles = {
    primary: "bg-brand text-white hover:bg-brand-dark",
    dark: "bg-ink text-white hover:bg-black",
    outline: "border border-gray-300 bg-white text-gray-900 hover:bg-gray-50",
    blue: "bg-blue-700 text-white hover:bg-blue-800",
    green: "bg-green-700 text-white hover:bg-green-800",
    ghost: "text-brand hover:underline",
  };
  return `${base} ${styles[variant]}`;
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 md:gap-4">
      <div className="min-w-0">
        <h1 className="text-xl font-extrabold leading-tight sm:text-2xl md:text-3xl">{title}</h1>
        {subtitle ? <p className="mt-0.5 text-xs text-gray-600 sm:text-sm md:mt-1">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">{actions}</div> : null}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl bg-white shadow-[0_0_0_1px_#e5e7eb] ${className}`}>{children}</section>;
}

export function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-semibold text-gray-700">
        {label}
      </label>
      {children}
      {hint && !error ? <p className="text-xs text-gray-500">{hint}</p> : null}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="text-xs font-semibold text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "error" | "success" | "warning"; children: ReactNode }) {
  const tones = {
    info: "bg-blue-50 text-blue-900",
    error: "bg-red-50 text-red-800",
    success: "bg-green-50 text-green-800",
    warning: "bg-amber-50 text-amber-900",
  };
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-xl px-4 py-3 text-sm ${tones[tone]}`}>
      {children}
    </div>
  );
}

export function Badge({ tone, children }: { tone: "amber" | "blue" | "green" | "gray" | "red"; children: ReactNode }) {
  const tones = {
    amber: "bg-amber-100 text-amber-800",
    blue: "bg-blue-100 text-blue-800",
    green: "bg-green-100 text-green-800",
    gray: "bg-gray-100 text-gray-700",
    red: "bg-red-100 text-red-800",
  };
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${tones[tone]}`}>{children}</span>;
}

export function Tabs({ items }: { items: { href: string; label: string; active: boolean }[] }) {
  return (
    <nav aria-label="Tabs" className="inline-flex flex-wrap gap-1 rounded-xl bg-gray-200 p-1">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.active ? "page" : undefined}
          className={`rounded-lg px-4 py-2 text-sm font-semibold ${
            item.active ? "bg-white text-gray-900 shadow-sm" : "text-gray-700 hover:text-gray-900"
          }`}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
