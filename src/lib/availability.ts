import { db } from "@/lib/db";
import { availabilityRules, blockedDates, bookings } from "@/lib/db/schema";
import { eq, and, gte, lt, inArray } from "drizzle-orm";
import { dateStringInTimeZone, dayOfWeekForDateString, zonedTimeToUtc } from "@/lib/timezone";
import {
  AVAILABILITY_WINDOW_DAYS,
  BOOKING_TIMEZONE,
  MIN_NOTICE_MINUTES,
  getSessionTypes,
  SessionTypeKey,
} from "@/lib/bookingConfig";

export interface DaySlots {
  date: string; // "YYYY-MM-DD" in BOOKING_TIMEZONE
  slots: string[]; // ISO UTC instants
}

// Recomputes open slots from scratch on every call — trainer-availability
// rules + blocked dates + currently-held bookings. Fine at solo-trainer
// traffic; this is the single source of truth both the public availability
// endpoint AND the booking-creation route re-derive from, so a client can
// never book a slot that isn't genuinely open (Reliability Patterns — never
// trust a client-supplied slot without recomputing server-side).
export async function getAvailableSlots(type: SessionTypeKey): Promise<DaySlots[]> {
  const sessionTypes = await getSessionTypes();
  const duration = sessionTypes[type].durationMinutes;

  const rules = await db
    .select()
    .from(availabilityRules)
    .where(eq(availabilityRules.active, true));
  if (rules.length === 0) return [];

  const now = new Date();
  const earliestStart = new Date(now.getTime() + MIN_NOTICE_MINUTES * 60_000);
  const rangeEnd = new Date(
    now.getTime() + AVAILABILITY_WINDOW_DAYS * 24 * 60 * 60_000,
  );

  const [blocked, holding] = await Promise.all([
    db.select().from(blockedDates),
    db
      .select({ scheduledStart: bookings.scheduledStart, scheduledEnd: bookings.scheduledEnd })
      .from(bookings)
      .where(
        and(
          inArray(bookings.status, ["pending_payment", "confirmed"]),
          // Overlap, not start: a booking that began before now can still
          // run into the first open slot.
          gte(bookings.scheduledEnd, now),
          lt(bookings.scheduledStart, rangeEnd),
        ),
      ),
  ]);
  const { wholeDays, partial } = splitBlocks(blocked);
  // Held bookings as [start, end) instants. Compared by overlap, not by
  // matching start time: a 30-minute call at 9:30 must also close the
  // 9:00 hour-long session slot, or the two would double-book.
  const taken = holding.map((h) => [h.scheduledStart.getTime(), h.scheduledEnd.getTime()] as const);

  const days: DaySlots[] = [];
  for (let i = 0; i < AVAILABILITY_WINDOW_DAYS; i++) {
    const cursor = new Date(now.getTime() + i * 24 * 60 * 60_000);
    const dateStr = dateStringInTimeZone(cursor, BOOKING_TIMEZONE);
    if (wholeDays.has(dateStr)) continue;
    const dayBlocks = partial.get(dateStr) ?? [];

    const dow = dayOfWeekForDateString(dateStr);
    const todaysRules = rules.filter((r) => r.dayOfWeek === dow);
    if (todaysRules.length === 0) continue;

    const slots: string[] = [];
    for (const rule of todaysRules) {
      for (
        let m = rule.startMinutes;
        m + duration <= rule.endMinutes;
        m += duration
      ) {
        const slotStart = zonedTimeToUtc(dateStr, m, BOOKING_TIMEZONE);
        if (slotStart < earliestStart) continue;
        if (slotStart >= rangeEnd) continue;
        if (dayBlocks.some(([bs, be]) => overlaps(m, m + duration, bs, be))) continue;
        const s0 = slotStart.getTime();
        const s1 = s0 + duration * 60_000;
        if (taken.some(([bs, be]) => overlaps(s0, s1, bs, be))) continue;
        slots.push(slotStart.toISOString());
      }
    }
    if (slots.length > 0) {
      days.push({ date: dateStr, slots: slots.sort() });
    }
  }
  return days;
}

/** Half-open ranges: back-to-back ([9,10) and [10,11)) do not overlap. */
export function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

/** Whole-day blocks (no times) vs. per-date lists of [start, end) minute ranges. */
export function splitBlocks(
  blocked: { date: string; startMinutes: number | null; endMinutes: number | null }[],
) {
  const wholeDays = new Set<string>();
  const partial = new Map<string, [number, number][]>();
  for (const b of blocked) {
    if (b.startMinutes == null || b.endMinutes == null) {
      wholeDays.add(b.date);
    } else {
      const list = partial.get(b.date) ?? [];
      list.push([b.startMinutes, b.endMinutes]);
      partial.set(b.date, list);
    }
  }
  return { wholeDays, partial };
}

export type SlotCheckResult =
  | { ok: true; end: Date }
  | { ok: false; reason: string };

/** Re-validates a client-supplied slot against freshly recomputed
 * availability — never trust the client's claim that a slot is open. */
export async function isSlotAvailable(
  type: SessionTypeKey,
  startIso: string,
): Promise<SlotCheckResult> {
  const start = new Date(startIso);
  if (Number.isNaN(start.getTime())) {
    return { ok: false, reason: "invalid time" };
  }

  const sessionTypes = await getSessionTypes();
  const duration = sessionTypes[type].durationMinutes;
  const end = new Date(start.getTime() + duration * 60_000);

  const days = await getAvailableSlots(type);
  const dateStr = dateStringInTimeZone(start, BOOKING_TIMEZONE);
  const day = days.find((d) => d.date === dateStr);
  if (!day || !day.slots.includes(start.toISOString())) {
    return { ok: false, reason: "slot no longer available" };
  }

  return { ok: true, end };
}
