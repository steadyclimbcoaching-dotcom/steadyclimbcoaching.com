import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { availabilityRules, blockedDates, bookings } from "@/lib/db/schema";
import { BOOKING_TIMEZONE } from "@/lib/bookingConfig";
import { dateStringInTimeZone, dayOfWeekForDateString, zonedTimeToUtc } from "@/lib/timezone";
import { truncateTestTables } from "@/test/dbHelpers";
import { getAvailableSlots, isSlotAvailable } from "./availability";

// Fixed "now" so every test is deterministic regardless of when it actually
// runs — 2026-09-10T16:00:00Z is 12:00pm America/New_York (EDT, UTC-4).
const NOW = new Date("2026-09-10T16:00:00.000Z");

async function seedAllDaysOpen() {
  const rows = Array.from({ length: 7 }, (_, dayOfWeek) => ({
    dayOfWeek,
    startMinutes: 0,
    endMinutes: 24 * 60,
    active: true,
  }));
  await db.insert(availabilityRules).values(rows);
}

beforeEach(async () => {
  await truncateTestTables();
  // Only fake Date — faking setTimeout/setInterval too breaks the
  // underlying postgres driver's own internal timers and hangs every query.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("getAvailableSlots", () => {
  it("excludes a blocked date but keeps its neighbors open", async () => {
    await seedAllDaysOpen();
    const blockedDateStr = dateStringInTimeZone(
      new Date(NOW.getTime() + 3 * 24 * 60 * 60_000),
      BOOKING_TIMEZONE,
    );
    await db.insert(blockedDates).values({ date: blockedDateStr, reason: "vacation" });

    const days = await getAvailableSlots("training_session");

    expect(days.some((d) => d.date === blockedDateStr)).toBe(false);
    const neighborDateStr = dateStringInTimeZone(
      new Date(NOW.getTime() + 2 * 24 * 60 * 60_000),
      BOOKING_TIMEZONE,
    );
    expect(days.some((d) => d.date === neighborDateStr)).toBe(true);
  });

  it("excludes a slot already held by a pending/confirmed booking", async () => {
    const todayStr = dateStringInTimeZone(NOW, BOOKING_TIMEZONE);
    await db.insert(availabilityRules).values({
      dayOfWeek: dayOfWeekForDateString(todayStr),
      startMinutes: 0,
      endMinutes: 24 * 60,
      active: true,
    });
    const takenStart = zonedTimeToUtc(todayStr, 15 * 60, BOOKING_TIMEZONE); // 3:00pm local
    await db.insert(bookings).values({
      sessionType: "training_session",
      scheduledStart: takenStart,
      scheduledEnd: new Date(takenStart.getTime() + 60 * 60_000),
      clientName: "Existing Client",
      clientEmail: "existing@example.com",
      status: "confirmed",
    });

    const days = await getAvailableSlots("training_session");
    const today = days.find((d) => d.date === todayStr);
    expect(today).toBeDefined();
    expect(today!.slots).not.toContain(takenStart.toISOString());

    const openStart = zonedTimeToUtc(todayStr, 16 * 60, BOOKING_TIMEZONE); // 4:00pm local
    expect(today!.slots).toContain(openStart.toISOString());
  });

  it("blocks only the chosen hours when a block has times", async () => {
    await seedAllDaysOpen();
    const dateStr = dateStringInTimeZone(new Date(NOW.getTime() + 3 * 24 * 60 * 60_000), BOOKING_TIMEZONE);
    // 10:00-12:30 blocked: the 10 and 11 o'clock hours and the 12:00 hour
    // (which would run into the block) close; 9:00 and 13:00 stay open.
    await db.insert(blockedDates).values({ date: dateStr, startMinutes: 10 * 60, endMinutes: 12 * 60 + 30, reason: "dentist" });

    const day = (await getAvailableSlots("training_session")).find((d) => d.date === dateStr);
    expect(day).toBeDefined();
    const at = (h: number) => zonedTimeToUtc(dateStr, h * 60, BOOKING_TIMEZONE).toISOString();
    expect(day!.slots).toContain(at(9));
    expect(day!.slots).not.toContain(at(10));
    expect(day!.slots).not.toContain(at(11));
    expect(day!.slots).not.toContain(at(12));
    expect(day!.slots).toContain(at(13));
  });

  it("closes slots that overlap a booking of a different length", async () => {
    const todayStr = dateStringInTimeZone(NOW, BOOKING_TIMEZONE);
    await db.insert(availabilityRules).values({
      dayOfWeek: dayOfWeekForDateString(todayStr),
      startMinutes: 0,
      endMinutes: 24 * 60,
      active: true,
    });
    // A 30-minute call at 3:30pm must close the hour-long 3:00pm session.
    const callStart = zonedTimeToUtc(todayStr, 15 * 60 + 30, BOOKING_TIMEZONE);
    await db.insert(bookings).values({
      sessionType: "discovery_call",
      scheduledStart: callStart,
      scheduledEnd: new Date(callStart.getTime() + 30 * 60_000),
      clientName: "Caller",
      clientEmail: "caller@example.com",
      status: "confirmed",
    });

    const today = (await getAvailableSlots("training_session")).find((d) => d.date === todayStr);
    expect(today!.slots).not.toContain(zonedTimeToUtc(todayStr, 15 * 60, BOOKING_TIMEZONE).toISOString());
    expect(today!.slots).toContain(zonedTimeToUtc(todayStr, 16 * 60, BOOKING_TIMEZONE).toISOString());
  });

  it("frees the slot again once a booking is cancelled", async () => {
    await seedAllDaysOpen();
    const todayStr = dateStringInTimeZone(NOW, BOOKING_TIMEZONE);
    const start = zonedTimeToUtc(todayStr, 15 * 60, BOOKING_TIMEZONE);
    await db.insert(bookings).values({
      sessionType: "training_session",
      scheduledStart: start,
      scheduledEnd: new Date(start.getTime() + 60 * 60_000),
      clientName: "Gone",
      clientEmail: "gone@example.com",
      status: "cancelled",
    });

    const today = (await getAvailableSlots("training_session")).find((d) => d.date === todayStr);
    expect(today!.slots).toContain(start.toISOString());
  });

  it("never returns a slot inside the minimum-notice window", async () => {
    await seedAllDaysOpen();
    const todayStr = dateStringInTimeZone(NOW, BOOKING_TIMEZONE);
    const earliestAllowed = zonedTimeToUtc(todayStr, 14 * 60, BOOKING_TIMEZONE); // now (12pm) + 120min = 2pm

    const days = await getAvailableSlots("training_session");
    const today = days.find((d) => d.date === todayStr);
    expect(today).toBeDefined();
    for (const iso of today!.slots) {
      expect(new Date(iso).getTime()).toBeGreaterThanOrEqual(earliestAllowed.getTime());
    }
  });
});

describe("isSlotAvailable", () => {
  it("accepts a genuinely open slot", async () => {
    await seedAllDaysOpen();
    const todayStr = dateStringInTimeZone(NOW, BOOKING_TIMEZONE);
    const openStart = zonedTimeToUtc(todayStr, 16 * 60, BOOKING_TIMEZONE);

    const result = await isSlotAvailable("training_session", openStart.toISOString());
    expect(result.ok).toBe(true);
  });

  it("rejects a slot that's already taken", async () => {
    const todayStr = dateStringInTimeZone(NOW, BOOKING_TIMEZONE);
    await db.insert(availabilityRules).values({
      dayOfWeek: new Date(NOW).getUTCDay(),
      startMinutes: 0,
      endMinutes: 24 * 60,
      active: true,
    });
    const takenStart = zonedTimeToUtc(todayStr, 15 * 60, BOOKING_TIMEZONE);
    await db.insert(bookings).values({
      sessionType: "training_session",
      scheduledStart: takenStart,
      scheduledEnd: new Date(takenStart.getTime() + 60 * 60_000),
      clientName: "Existing Client",
      clientEmail: "existing@example.com",
      status: "pending_payment",
    });

    const result = await isSlotAvailable("training_session", takenStart.toISOString());
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe("slot no longer available");
  });

  it("rejects a malformed time string", async () => {
    const result = await isSlotAvailable("training_session", "not-a-real-date");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe("invalid time");
  });
});
