"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { inputClass } from "@/components/ui";

// Search box that updates the results as you type (after a short pause), with
// no Search button. The text is kept in the URL (?q=), so a reload keeps it.
export function LiveSearch({ placeholder, label, param = "q" }: { placeholder: string; label: string; param?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [value, setValue] = useState(params.get(param) ?? "");
  const [pending, startTransition] = useTransition();
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => {
      const next = new URLSearchParams(params.toString());
      const clean = value.replace(/[^\p{L}\d\s+-]/gu, "").trim().slice(0, 40);
      if (clean) next.set(param, clean);
      else next.delete(param);
      startTransition(() => router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false }));
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <div role="search" className="relative max-w-xl">
      <label htmlFor={`live-${param}`} className="sr-only">
        {label}
      </label>
      <svg className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <path d="M21 21l-4.3-4.3" />
      </svg>
      <input
        id={`live-${param}`}
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value.slice(0, 40))}
        placeholder={placeholder}
        autoComplete="off"
        className={`${inputClass} pl-10 pr-24`}
      />
      <span aria-live="polite" className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-500">
        {pending ? "Searching..." : ""}
      </span>
    </div>
  );
}
