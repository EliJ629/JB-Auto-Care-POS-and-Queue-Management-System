import Link from "next/link";
import { Notice, buttonClass } from "@/components/ui";
import { manilaToday } from "@/lib/format";
import type { DateRange } from "@/lib/range";

// Quick periods plus a calendar for any date range. Plain GET form, so it
// works without JavaScript and the chosen range stays in the URL.
export function RangePicker({
  basePath,
  keep = {},
  range,
  error,
}: {
  basePath: string;
  keep?: Record<string, string>;
  range: DateRange;
  error?: string;
}) {
  const keepQuery = new URLSearchParams(keep).toString();
  const href = (period: string) => `${basePath}?${keepQuery ? `${keepQuery}&` : ""}period=${period}`;
  const today = manilaToday();

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-2">
        {(["today", "week", "month"] as const).map((p) => (
          <Link
            key={p}
            href={href(p)}
            aria-current={p === range.period ? "page" : undefined}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${p === range.period ? "bg-ink text-white" : "bg-white shadow-[0_0_0_1px_#e5e7eb]"}`}
          >
            {p === "today" ? "Today" : p === "week" ? "Last 7 days" : "This month"}
          </Link>
        ))}
        <form method="get" action={basePath} className={`flex flex-wrap items-end gap-2 rounded-2xl px-3 py-2 ${range.period === "custom" ? "bg-ink text-white" : "bg-white shadow-[0_0_0_1px_#e5e7eb]"}`}>
          {Object.entries(keep).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
          <input type="hidden" name="period" value="custom" />
          <label className="flex flex-col text-xs font-semibold">
            From
            <input type="date" name="from" required max={today} defaultValue={range.fromDate} className="h-9 rounded-lg border border-gray-300 bg-white px-2 text-sm text-gray-900" />
          </label>
          <label className="flex flex-col text-xs font-semibold">
            To
            <input type="date" name="to" required max={today} defaultValue={range.toDate} className="h-9 rounded-lg border border-gray-300 bg-white px-2 text-sm text-gray-900" />
          </label>
          <button type="submit" className={`${buttonClass("primary")} h-9 px-3 text-xs`}>
            Show
          </button>
        </form>
      </div>
      {error ? <Notice tone="error">{error}. Showing today instead.</Notice> : null}
    </div>
  );
}
