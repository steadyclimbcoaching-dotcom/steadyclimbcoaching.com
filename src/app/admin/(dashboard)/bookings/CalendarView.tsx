import { and, eq, gte, inArray, lt, lte } from "drizzle-orm";
import { db } from "@/lib/db";
import { blockedDates, bookings, checkoutSessions } from "@/lib/db/schema";
import { BOOKING_TIMEZONE } from "@/lib/bookingConfig";
import { dateStringInTimeZone, dayOfWeekForDateString, zonedTimeToUtc } from "@/lib/timezone";
import { getPricingConfig } from "@/lib/pricing";
import { getAddBookingData } from "@/components/admin/AddBookingButton";
import BookingsCalendar, { type CalendarBlock, type CalendarEvent } from "@/components/admin/BookingsCalendar";

/** "YYYY-MM" from the URL, or this month in Richard's time zone. */
export function parseMonth(value: string | undefined, today: string): string {
  if (value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return value;
  return today.slice(0, 7);
}

/** Plain calendar-date arithmetic on "YYYY-MM-DD" strings (no time zones). */
function addDays(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

function shiftMonth(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

function timeLabel(d: Date) {
  return d
    .toLocaleTimeString("en-US", { timeZone: BOOKING_TIMEZONE, hour: "numeric", minute: "2-digit" })
    .replace(":00", "");
}

/** The six-week Sunday-first grid that contains `month`. */
export function monthGrid(month: string): string[] {
  const first = `${month}-01`;
  const start = addDays(first, -dayOfWeekForDateString(first));
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

export default async function CalendarView({ month }: { month: string }) {
  const now = new Date();
  const today = dateStringInTimeZone(now, BOOKING_TIMEZONE);
  const days = monthGrid(month);
  const rangeStart = zonedTimeToUtc(days[0], 0, BOOKING_TIMEZONE);
  const rangeEnd = zonedTimeToUtc(addDays(days[days.length - 1], 1), 0, BOOKING_TIMEZONE);

  const [rows, blocks, pricing, addBooking] = await Promise.all([
    db
      .select({
        b: bookings,
        amountCents: checkoutSessions.amountCents,
        currency: checkoutSessions.currency,
        refundedAt: checkoutSessions.refundedAt,
        paymentKind: checkoutSessions.kind,
      })
      .from(bookings)
      .leftJoin(
        checkoutSessions,
        and(eq(checkoutSessions.bookingId, bookings.id), eq(checkoutSessions.status, "completed")),
      )
      // The calendar is the schedule: what's held. Cancelled and expired
      // bookings stay in the list view.
      .where(
        and(
          inArray(bookings.status, ["confirmed", "pending_payment"]),
          gte(bookings.scheduledStart, rangeStart),
          lt(bookings.scheduledStart, rangeEnd),
        ),
      )
      .orderBy(bookings.scheduledStart),
    db
      .select()
      .from(blockedDates)
      .where(and(gte(blockedDates.date, days[0]), lte(blockedDates.date, days[days.length - 1]))),
    getPricingConfig(),
    getAddBookingData(),
  ]);

  const events: CalendarEvent[] = rows.map(({ b, amountCents, currency, refundedAt, paymentKind }) => ({
    id: b.id,
    day: dateStringInTimeZone(b.scheduledStart, BOOKING_TIMEZONE),
    start: timeLabel(b.scheduledStart),
    end: timeLabel(b.scheduledEnd),
    startsAt: b.scheduledStart.toISOString(),
    past: b.scheduledEnd <= now,
    clientName: b.clientName,
    clientEmail: b.clientEmail,
    sessionType: b.sessionType,
    status: b.status,
    videoProvider: b.videoProvider,
    joinUrl: b.videoJoinUrl,
    manualPayment: b.manualPayment,
    payment:
      amountCents != null
        ? { amountCents, currency: currency ?? "usd", refunded: !!refundedAt, offsite: paymentKind === "offsite" }
        : null,
  }));

  const blocked: CalendarBlock[] = blocks.map((b) => ({
    id: b.id,
    day: b.date,
    startMinutes: b.startMinutes,
    endMinutes: b.endMinutes,
    reason: b.reason,
  }));

  return (
    <BookingsCalendar
      month={month}
      prevMonth={shiftMonth(month, -1)}
      nextMonth={shiftMonth(month, 1)}
      thisMonth={today.slice(0, 7)}
      today={today}
      days={days}
      events={events}
      blocks={blocked}
      priceCents={pricing.amountCents}
      addBooking={addBooking}
    />
  );
}
