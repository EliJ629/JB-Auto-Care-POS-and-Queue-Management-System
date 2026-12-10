// Formatting helpers. The shop runs on Philippine time (UTC+8, no daylight saving).

const TZ = "Asia/Manila";

const pesoFormat = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

export function peso(value: number | string | null | undefined): string {
  return pesoFormat.format(Number(value ?? 0));
}

export function timeLabel(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString("en-PH", {
    timeZone: TZ,
    hour: "numeric",
    minute: "2-digit",
  });
}

export function dateLabel(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-PH", {
    timeZone: TZ,
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function minutesSince(iso: string | null | undefined, now = Date.now()): number {
  if (!iso) return 0;
  return Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
}

// Today's date in Manila as YYYY-MM-DD.
export function manilaToday(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: TZ });
}

function addDays(ymd: string, days: number): string {
  const d = new Date(`${ymd}T00:00:00+08:00`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toLocaleDateString("en-CA", { timeZone: TZ });
}

export type Period = "today" | "week" | "month";

// Start and end (exclusive) of a period in Manila time, as ISO strings.
export function periodRange(period: Period): { from: string; to: string; label: string } {
  const today = manilaToday();
  const tomorrow = addDays(today, 1);
  if (period === "week") {
    return { from: `${addDays(today, -6)}T00:00:00+08:00`, to: `${tomorrow}T00:00:00+08:00`, label: "Last 7 days" };
  }
  if (period === "month") {
    const first = `${today.slice(0, 8)}01`;
    return { from: `${first}T00:00:00+08:00`, to: `${tomorrow}T00:00:00+08:00`, label: "This month" };
  }
  return { from: `${today}T00:00:00+08:00`, to: `${tomorrow}T00:00:00+08:00`, label: "Today" };
}

export function parsePeriod(value: string | string[] | undefined): Period {
  return value === "week" || value === "month" ? value : "today";
}

export function manilaHour(iso: string): number {
  return Number(
    new Date(iso).toLocaleString("en-US", { timeZone: TZ, hour: "numeric", hour12: false }),
  ) % 24;
}

export const TIER_LABELS: Record<string, string> = {
  small: "Small",
  medium: "Medium",
  large: "Large",
  xl: "XL",
  van: "Van",
};
