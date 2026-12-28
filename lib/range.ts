import { dateLabel, manilaToday, parsePeriod, periodRange, type Period } from "@/lib/format";
import { dateRangeSchema } from "@/lib/validation";

export interface DateRange {
  period: Period | "custom";
  from: string; // ISO start, inclusive
  to: string; // ISO end, exclusive
  label: string;
  fromDate: string; // YYYY-MM-DD, for the calendar inputs
  toDate: string;
  query: string; // search params that reproduce this range
}

function nextDay(ymd: string): string {
  const d = new Date(`${ymd}T00:00:00+08:00`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toLocaleDateString("en-CA", { timeZone: "Asia/Manila" });
}

type Params = Record<string, string | string[] | undefined>;

// Reads ?period=today|week|month or ?period=custom&from=YYYY-MM-DD&to=YYYY-MM-DD.
// A bad custom range falls back to today, so a typed URL can't break the page.
export function resolveRange(sp: Params): DateRange & { error?: string } {
  if (sp.period === "custom") {
    const parsed = dateRangeSchema.safeParse({ from: sp.from, to: sp.to });
    if (parsed.success) {
      const { from, to } = parsed.data;
      return {
        period: "custom",
        from: `${from}T00:00:00+08:00`,
        to: `${nextDay(to)}T00:00:00+08:00`,
        label: from === to ? dateLabel(`${from}T12:00:00+08:00`) : `${dateLabel(`${from}T12:00:00+08:00`)} to ${dateLabel(`${to}T12:00:00+08:00`)}`,
        fromDate: from,
        toDate: to,
        query: `period=custom&from=${from}&to=${to}`,
      };
    }
    const fallback = resolveRange({ period: "today" });
    return { ...fallback, error: parsed.error.issues[0]?.message ?? "Invalid dates" };
  }

  const period = parsePeriod(sp.period);
  const r = periodRange(period);
  const today = manilaToday();
  return {
    period,
    from: r.from,
    to: r.to,
    label: r.label,
    fromDate: r.from.slice(0, 10),
    toDate: today,
    query: `period=${period}`,
  };
}
