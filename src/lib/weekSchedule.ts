import { and, gte, inArray, lt } from "drizzle-orm";
import { db } from "@/lib/db";
import { bookings } from "@/lib/db/schema";
import { BOOKING_TIMEZONE } from "@/lib/bookingConfig";
import { dateStringInTimeZone, dayOfWeekForDateString, zonedTimeToUtc } from "@/lib/timezone";

/**
 * "How busy am I this week?" — sessions per day, Monday to Sunday, in
 * Richard's time zone. Counts what's held (confirmed, or waiting on
 * checkout), so cancelled sessions drop out.
 */

export interface WeekDay {
  date: string; // "YYYY-MM-DD"
  label: string; // "Mo"
  training: number;
  calls: number;
  isToday: boolean;
}

export interface WeekSchedule {
  days: WeekDay[];
  training: number;
  calls: number;
  total: number;
  lastWeekTotal: number;
  /** Whether the week is still to come in full ("this week so far" otherwise). */
  remaining: number;
}

const LABELS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

function addDays(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** The Monday-to-Sunday week containing `date`. */
export function weekDates(date: string): string[] {
  const monday = addDays(date, -((dayOfWeekForDateString(date) + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export function summarizeWeek(
  sessions: { start: Date; sessionType: string }[],
  lastWeekCount: number,
  now: Date,
  timeZone: string,
): WeekSchedule {
  const today = dateStringInTimeZone(now, timeZone);
  const dates = weekDates(today);
  const days: WeekDay[] = dates.map((date, i) => ({
    date,
    label: LABELS[i],
    training: 0,
    calls: 0,
    isToday: date === today,
  }));
  let remaining = 0;
  for (const s of sessions) {
    const day = days.find((d) => d.date === dateStringInTimeZone(s.start, timeZone));
    if (!day) continue;
    if (s.sessionType === "discovery_call") day.calls++;
    else day.training++;
    if (s.start > now) remaining++;
  }
  const training = days.reduce((n, d) => n + d.training, 0);
  const calls = days.reduce((n, d) => n + d.calls, 0);
  return { days, training, calls, total: training + calls, lastWeekTotal: lastWeekCount, remaining };
}

export async function getWeekSchedule(now: Date): Promise<WeekSchedule> {
  const dates = weekDates(dateStringInTimeZone(now, BOOKING_TIMEZONE));
  const start = zonedTimeToUtc(dates[0], 0, BOOKING_TIMEZONE);
  const end = zonedTimeToUtc(addDays(dates[6], 1), 0, BOOKING_TIMEZONE);
  const lastStart = zonedTimeToUtc(addDays(dates[0], -7), 0, BOOKING_TIMEZONE);
  const held = inArray(bookings.status, ["confirmed", "pending_payment"]);

  const [thisWeek, lastWeek] = await Promise.all([
    db
      .select({ start: bookings.scheduledStart, sessionType: bookings.sessionType })
      .from(bookings)
      .where(and(held, gte(bookings.scheduledStart, start), lt(bookings.scheduledStart, end))),
    db
      .select({ start: bookings.scheduledStart })
      .from(bookings)
      .where(and(held, gte(bookings.scheduledStart, lastStart), lt(bookings.scheduledStart, start))),
  ]);
  return summarizeWeek(thisWeek, lastWeek.length, now, BOOKING_TIMEZONE);
}
