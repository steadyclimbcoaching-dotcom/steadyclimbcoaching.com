import { BOOKING_TIMEZONE } from "@/lib/bookingConfig";

// Shared formatting for the admin dashboard and Insights pages.

export const fmtPct = (v: number | null) => (v === null ? "—" : `${v.toFixed(v < 10 && v > 0 ? 1 : 0)}%`);

export function fmtWhen(d: Date | string) {
  return new Date(d).toLocaleString("en-US", {
    timeZone: BOOKING_TIMEZONE,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function fmtTime(d: Date | string) {
  return new Date(d).toLocaleTimeString("en-US", { timeZone: BOOKING_TIMEZONE, hour: "numeric", minute: "2-digit" });
}

// YYYY-MM-DD in the business's timezone, for grouping by calendar day.
export function dayKey(d: Date | string) {
  return new Date(d).toLocaleDateString("en-CA", { timeZone: BOOKING_TIMEZONE });
}

// "Today", "Tomorrow" or "Wed, Dec 9", in the business's timezone.
export function dayLabel(d: Date | string, now: Date) {
  const key = dayKey(d);
  if (key === dayKey(now)) return "Today";
  if (key === dayKey(new Date(now.getTime() + 24 * 60 * 60_000))) return "Tomorrow";
  return new Date(d).toLocaleDateString("en-US", { timeZone: BOOKING_TIMEZONE, weekday: "short", month: "short", day: "numeric" });
}
