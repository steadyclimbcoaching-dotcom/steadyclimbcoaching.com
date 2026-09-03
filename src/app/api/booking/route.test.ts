import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { availabilityRules, bookings } from "@/lib/db/schema";
import { BOOKING_TIMEZONE } from "@/lib/bookingConfig";
import { dateStringInTimeZone, dayOfWeekForDateString, zonedTimeToUtc } from "@/lib/timezone";
import { truncateTestTables } from "@/test/dbHelpers";
import { flushAfterCallbacks } from "@/test/afterMock";

// vi.mock factories are hoisted above all imports, so the mock for
// next/server's `after` must import afterMock itself rather than reference
// a top-level import binding (which wouldn't be initialized yet).
vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  const { mockAfter } = await import("@/test/afterMock");
  return { ...actual, after: mockAfter };
});

vi.mock("@/lib/email", () => ({
  sendEmail: vi.fn(async () => ({ success: true, provider: "resend" as const })),
}));

const NOW = new Date("2026-09-10T16:00:00.000Z");

beforeEach(async () => {
  await truncateTestTables();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("POST /api/booking — double-booking guard", () => {
  it("only lets one of two concurrent requests for the identical slot succeed", async () => {
    const todayStr = dateStringInTimeZone(NOW, BOOKING_TIMEZONE);
    await db.insert(availabilityRules).values({
      dayOfWeek: dayOfWeekForDateString(todayStr),
      startMinutes: 0,
      endMinutes: 24 * 60,
      active: true,
    });
    const slotStart = zonedTimeToUtc(todayStr, 16 * 60, BOOKING_TIMEZONE);

    // Imported after the mocks above are registered, and after fake timers
    // are set, so the route's own module-level state (none here) and any
    // Date usage during the request see the fixed NOW.
    const { POST } = await import("./route");

    const makeRequest = () =>
      new NextRequest("http://localhost/api/booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "discovery_call",
          startTime: slotStart.toISOString(),
          clientName: "Race Condition Client",
          clientEmail: "race@example.com",
        }),
      });

    // Both requests pass the app-level isSlotAvailable pre-check before
    // either has inserted — proving the DB's partial unique index
    // (uq_bookings_active_slot), not the pre-check, is what actually
    // prevents the double-booking.
    const [resA, resB] = await Promise.all([POST(makeRequest()), POST(makeRequest())]);
    await flushAfterCallbacks();

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);

    const rows = await db.select().from(bookings);
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe("confirmed");
    expect(rows[0].scheduledStart.toISOString()).toBe(slotStart.toISOString());
  });
});
