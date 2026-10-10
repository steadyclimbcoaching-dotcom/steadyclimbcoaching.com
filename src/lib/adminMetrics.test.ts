import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { availabilityRules, bookings, checkoutSessions, funnelEvents, questionnaireResponses } from "@/lib/db/schema";
import { truncateTestTables } from "@/test/dbHelpers";
import { rangeBounds } from "./adminMetricsMath";
import { getOverview } from "./adminMetrics";

// Thursday 2026-09-10, 12:00pm EDT.
const NOW = new Date("2026-09-10T16:00:00.000Z");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 24 * 60 * 60_000);
const hoursFromNow = (n: number) => new Date(NOW.getTime() + n * 60 * 60_000);

let slot = 0;
// Every booking needs a distinct start time (partial unique index on active slots).
function booking(over: Partial<typeof bookings.$inferInsert>) {
  slot += 1;
  const start = over.scheduledStart ?? new Date(NOW.getTime() + slot * 24 * 60 * 60_000);
  return {
    sessionType: "training_session",
    clientName: "Client",
    clientEmail: "client@example.com",
    status: "confirmed",
    scheduledStart: start,
    scheduledEnd: new Date(start.getTime() + 60 * 60_000),
    ...over,
  };
}

beforeEach(async () => {
  await truncateTestTables();
  slot = 0;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("getOverview", () => {
  it("computes revenue, bookings, conversion, abandonment and funnel for the window vs the one before", async () => {
    await db.insert(bookings).values([
      // Ana: call 10 days ago, then a paid session — converts.
      booking({ sessionType: "discovery_call", clientName: "Ana", clientEmail: "ana@example.com", createdAt: daysAgo(10) }),
      booking({ clientName: "Ana", clientEmail: "ANA@example.com", createdAt: daysAgo(8) }),
      // Ben: call only — doesn't convert.
      booking({ sessionType: "discovery_call", clientName: "Ben", clientEmail: "ben@example.com", createdAt: daysAgo(5) }),
      // Cancelled booking in window.
      booking({ clientName: "Cy", clientEmail: "cy@example.com", status: "cancelled", createdAt: daysAgo(3) }),
      // Previous window: one paid session.
      booking({ clientName: "Dee", clientEmail: "dee@example.com", createdAt: daysAgo(40), scheduledStart: daysAgo(38) }),
    ]);
    await db.insert(checkoutSessions).values([
      { stripeCheckoutSessionId: "cs_1", clientEmail: "ana@example.com", kind: "one_time_session", status: "completed", amountCents: 15000, currency: "usd", createdAt: daysAgo(8), completedAt: daysAgo(8) },
      // Completed before amounts were recorded — counted as a payment, flagged as missing an amount.
      { stripeCheckoutSessionId: "cs_2", clientEmail: "old@example.com", kind: "one_time_session", status: "completed", createdAt: daysAgo(6), completedAt: daysAgo(6) },
      { stripeCheckoutSessionId: "cs_3", clientEmail: "cy@example.com", kind: "one_time_session", status: "expired", createdAt: daysAgo(3) },
      { stripeCheckoutSessionId: "cs_4", clientEmail: "dee@example.com", kind: "one_time_session", status: "completed", amountCents: 10000, currency: "usd", createdAt: daysAgo(40), completedAt: daysAgo(40) },
    ]);
    await db.insert(funnelEvents).values([
      { eventType: "visitor", sessionId: "s1", metadata: { ref: "www.google.com" }, createdAt: daysAgo(10) },
      { eventType: "visitor", sessionId: "s1", metadata: {}, createdAt: daysAgo(10) }, // same session again — counted once
      { eventType: "visitor", sessionId: "s2", metadata: { utm_source: "instagram" }, createdAt: daysAgo(5) },
      { eventType: "visitor", sessionId: "s3", metadata: null, createdAt: daysAgo(4) },
      { eventType: "booking_started", sessionId: "s1", createdAt: daysAgo(10) },
      { eventType: "checkout_started", sessionId: "s1", createdAt: daysAgo(8) },
      { eventType: "visitor", sessionId: "old", createdAt: daysAgo(45) },
    ]);

    const o = await getOverview(rangeBounds("30d", NOW), NOW);

    expect(o.current.revenueCents).toBe(15000);
    expect(o.current.paidCheckouts).toBe(2);
    expect(o.current.paidWithoutAmount).toBe(1);
    expect(o.previous.revenueCents).toBe(10000);
    expect(o.current.paidSessions).toBe(1);
    expect(o.current.strategyCalls).toBe(2);
    expect(o.previous.paidSessions).toBe(1);
    // Ana converted (email matched case-insensitively), Ben didn't.
    expect(o.current.callCohort).toBe(2);
    expect(o.current.callConverted).toBe(1);
    expect(o.current.uniqueVisitors).toBe(3);
    expect(o.current.checkoutsCompleted).toBe(2);
    expect(o.current.checkoutsExpired).toBe(1);
    expect(o.current.bookingsCreated).toBe(4);
    expect(o.current.bookingsLost).toBe(1);

    expect(o.funnel.map((f) => f.count)).toEqual([3, 1, 1, 3]);
    expect(o.sources).toEqual(
      expect.arrayContaining([
        { source: "Google", visitors: 1 },
        { source: "Instagram", visitors: 1 },
        { source: "Not recorded", visitors: 1 },
      ]),
    );
    // Revenue lands in the trend chart's bucket for the day it was paid.
    expect(o.trend.reduce((s, p) => s + p.revenue, 0)).toBe(150);
  });

  it("flags upcoming paid sessions whose client hasn't done their prep", async () => {
    const [done, notDone] = await db
      .insert(bookings)
      .values([
        booking({ clientName: "Prepared", clientEmail: "prep@example.com", scheduledStart: hoursFromNow(30) }),
        booking({ clientName: "Unprepared", clientEmail: "noprep@example.com", scheduledStart: hoursFromNow(54) }),
      ])
      .returning();
    await db.insert(questionnaireResponses).values({
      clientEmail: "PREP@example.com",
      clientName: "Prepared",
      goals: "Strength",
      activityLevel: "Moderate",
      consentBasis: "questionnaire_form_submission",
      waiverSignedAt: daysAgo(1),
    });

    const o = await getOverview(rangeBounds("7d", NOW), NOW);
    const byId = Object.fromEntries(o.prep.map((p) => [p.bookingId, p]));
    expect(byId[done.id]).toMatchObject({ hasQuestionnaire: true, waiverSigned: true });
    // Copyable link for Richard: absolute, pre-filled with this client and booking.
    expect(byId[notDone.id].questionnaireUrl).toMatch(/^https?:\/\/.+\/questionnaire\?email=noprep%40example\.com&booking=\d+$/);
    expect(byId[notDone.id]).toMatchObject({ hasQuestionnaire: false, waiverSigned: false });
  });

  it("measures schedule utilization against open hours", async () => {
    // Open 9:00–11:00 every day; one 1-hour session booked tomorrow at 9:00 EDT.
    await db.insert(availabilityRules).values(
      Array.from({ length: 7 }, (_, dayOfWeek) => ({ dayOfWeek, startMinutes: 9 * 60, endMinutes: 11 * 60, active: true })),
    );
    await db.insert(bookings).values(booking({ scheduledStart: new Date("2026-09-11T13:00:00.000Z") }));

    const o = await getOverview(rangeBounds("7d", NOW), NOW);
    // Today's 9–11 already passed; next 7 days = 7 open days x 2h (Fri..Thu incl. the 7th day's morning).
    expect(o.schedule.next7.bookedMinutes).toBe(60);
    expect(o.schedule.next7.openMinutes).toBe(7 * 120);
    expect(o.schedule.hasRules).toBe(true);
  });
});
