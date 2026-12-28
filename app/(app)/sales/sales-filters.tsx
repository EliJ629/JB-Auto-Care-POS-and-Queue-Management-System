"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

interface Option {
  value: string;
  label: string;
}

// Dropdown filters for Sales. Each change applies at once (no Apply button)
// and is kept in the URL, alongside the date range.
export function SalesFilters({
  washers,
  vehicleTypes,
  services,
}: {
  washers: Option[];
  vehicleTypes: Option[];
  services: Option[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();

  function set(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    startTransition(() => router.replace(`${pathname}?${next}`, { scroll: false }));
  }

  const active = ["method", "washer", "type", "service"].filter((k) => params.get(k));

  const select = (key: string, label: string, all: string, options: Option[]) => (
    <label className="flex min-w-[150px] flex-1 flex-col gap-1 text-xs font-semibold text-gray-700">
      {label}
      <select
        value={params.get(key) ?? ""}
        onChange={(e) => set(key, e.target.value)}
        className={`h-10 rounded-lg border bg-white px-2 text-sm text-gray-900 ${params.get(key) ? "border-brand ring-1 ring-brand" : "border-gray-300"}`}
      >
        <option value="">{all}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-white p-3 shadow-[0_0_0_1px_#e5e7eb]">
      <div className="flex flex-wrap items-end gap-2">
        {select("method", "Payment", "Cash and GCash", [
          { value: "cash", label: "Cash only" },
          { value: "gcash", label: "GCash only" },
        ])}
        {select("washer", "Washer", "All washers", washers)}
        {select("type", "Vehicle type", "All vehicle types", vehicleTypes)}
        {select("service", "Service", "All services", services)}
      </div>
      <div className="flex min-h-5 items-center justify-between text-xs text-gray-600">
        <span aria-live="polite">{pending ? "Updating..." : active.length ? `${active.length} filter${active.length > 1 ? "s" : ""} on` : "No filters"}</span>
        {active.length ? (
          <button
            type="button"
            onClick={() => {
              const next = new URLSearchParams(params.toString());
              active.forEach((k) => next.delete(k));
              startTransition(() => router.replace(`${pathname}?${next}`, { scroll: false }));
            }}
            className="font-bold text-brand hover:underline"
          >
            Clear filters
          </button>
        ) : null}
      </div>
    </div>
  );
}
