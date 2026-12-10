// Pure calculations behind the admin dashboard's KPIs — no DB access, so
// every rule here is unit-tested directly (adminMetricsMath.test.ts).
import { dateStringInTimeZone, dayOfWeekForDateString, zonedTimeToUtc } from "@/lib/timezone";

export const RANGE_OPTIONS = [
  { key: "7d", label: "Last 7 days", days: 7 },
  { key: "30d", label: "Last 30 days", days: 30 },
  { key: "90d", label: "Last 90 days", days: 90 },
] as const;

export type RangeKey = (typeof RANGE_OPTIONS)[number]["key"];

export function parseRange(value: string | undefined): RangeKey {
  return RANGE_OPTIONS.some((r) => r.key === value) ? (value as RangeKey) : "30d";
}

export interface DateRange {
  start: Date;
  end: Date;
  prevStart: Date;
  prevEnd: Date;
  days: number;
}

const DAY_MS = 24 * 60 * 60_000;

// The current window ends now; the comparison window is the equal-length
// stretch immediately before it ("vs previous 30 days").
export function rangeBounds(key: RangeKey, now: Date): DateRange {
  const days = RANGE_OPTIONS.find((r) => r.key === key)!.days;
  const end = now;
  const start = new Date(end.getTime() - days * DAY_MS);
  return { start, end, prevStart: new Date(start.getTime() - days * DAY_MS), prevEnd: start, days };
}

// Percent change vs the previous period. null = no meaningful comparison
// (nothing in the previous period), which the UI shows as "new" rather
// than a misleading +∞%.
export function pctChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / previous) * 100;
}

// A ratio as a percentage; null when the denominator is zero ("—").
export function rate(numerator: number, denominator: number): number | null {
  return denominator === 0 ? null : (numerator / denominator) * 100;
}

export interface Bucket {
  key: string; // "YYYY-MM-DD" of the bucket's first day, in the trainer's timezone
  label: string;
}

// Chart x-axis buckets: daily up to 31 days, weekly beyond that (90 daily
// bars are unreadable). Weeks are aligned to the range end, so the last
// bucket is always "the most recent 7 days".
export function buildBuckets(range: DateRange, timeZone: string): Bucket[] {
  const step = range.days > 31 ? 7 : 1;
  const count = Math.ceil(range.days / step);
  const buckets: Bucket[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const first = new Date(range.end.getTime() - (i * step + step - 1) * DAY_MS);
    const key = dateStringInTimeZone(first, timeZone);
    const label = first.toLocaleDateString("en-US", { timeZone, month: "short", day: "numeric" });
    buckets.push({ key, label });
  }
  return buckets;
}

// Which bucket a "YYYY-MM-DD" belongs to: the last bucket whose first day
// is on or before it.
export function bucketIndexFor(buckets: Bucket[], dateStr: string): number {
  for (let i = buckets.length - 1; i >= 0; i--) {
    if (buckets[i].key <= dateStr) return i;
  }
  return -1;
}

export interface AvailabilityRuleLike {
  dayOfWeek: number;
  startMinutes: number;
  endMinutes: number;
}

export interface Interval {
  start: Date;
  end: Date;
}

function overlapMinutes(a: Interval, b: Interval): number {
  const ms = Math.min(a.end.getTime(), b.end.getTime()) - Math.max(a.start.getTime(), b.start.getTime());
  return ms > 0 ? ms / 60_000 : 0;
}

// What's left of [start, end) once each blocked range is cut out of it.
export function subtractRanges(range: [number, number], blocks: [number, number][]): [number, number][] {
  let pieces: [number, number][] = [range];
  for (const [bs, be] of blocks) {
    pieces = pieces.flatMap(([s, e]): [number, number][] => {
      if (be <= s || bs >= e) return [[s, e]];
      const out: [number, number][] = [];
      if (bs > s) out.push([s, bs]);
      if (be < e) out.push([be, e]);
      return out;
    });
  }
  return pieces;
}

// Schedule utilization for the next `days` days: minutes already booked ÷
// minutes Richard has made bookable. Only time still ahead counts (today's
// elapsed hours aren't "unused capacity"), blocked dates contribute no
// capacity, and a booking only counts for the part inside open hours.
export function scheduleUtilization(input: {
  rules: AvailabilityRuleLike[];
  blockedDates: Set<string>;
  /** Partly blocked dates: [start, end) wall-clock minute ranges per date. */
  blockedTimes?: Map<string, [number, number][]>;
  bookings: Interval[];
  now: Date;
  days: number;
  timeZone: string;
}): { openMinutes: number; bookedMinutes: number; utilization: number | null } {
  const windowEnd = new Date(input.now.getTime() + input.days * DAY_MS);
  const window: Interval = { start: input.now, end: windowEnd };
  const open: Interval[] = [];
  const seen = new Set<string>();
  for (let i = 0; i <= input.days; i++) {
    const dateStr = dateStringInTimeZone(new Date(input.now.getTime() + i * DAY_MS), input.timeZone);
    if (seen.has(dateStr) || input.blockedDates.has(dateStr)) continue;
    seen.add(dateStr);
    const dow = dayOfWeekForDateString(dateStr);
    const blocks = input.blockedTimes?.get(dateStr) ?? [];
    for (const r of input.rules.filter((rule) => rule.dayOfWeek === dow)) {
      for (const [from, to] of subtractRanges([r.startMinutes, r.endMinutes], blocks)) {
        open.push({
          start: zonedTimeToUtc(dateStr, from, input.timeZone),
          end: zonedTimeToUtc(dateStr, to, input.timeZone),
        });
      }
    }
  }
  const openMinutes = open.reduce((sum, o) => sum + overlapMinutes(o, window), 0);
  const bookedMinutes = input.bookings.reduce(
    (sum, b) =>
      sum +
      open.reduce((s, o) => {
        const clipped = { start: new Date(Math.max(o.start.getTime(), window.start.getTime())), end: new Date(Math.min(o.end.getTime(), window.end.getTime())) };
        return s + overlapMinutes(b, clipped);
      }, 0),
    0,
  );
  return { openMinutes, bookedMinutes, utilization: rate(bookedMinutes, openMinutes) };
}

// Busiest-times heatmap: booking start times counted by weekday (0=Mon …
// 6=Sun, matching how the grid reads) × hour, in the trainer's timezone.
export function weekdayHourCounts(starts: Date[], timeZone: string): number[][] {
  const grid = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  const fmt = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short", hour: "numeric", hour12: false });
  const DOW: Record<string, number> = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };
  for (const s of starts) {
    const parts = Object.fromEntries(fmt.formatToParts(s).map((p) => [p.type, p.value]));
    const hour = Number(parts.hour) % 24; // some engines render midnight as "24"
    grid[DOW[parts.weekday]][hour] += 1;
  }
  return grid;
}

export function formatMoney(cents: number, currency = "usd"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
}
