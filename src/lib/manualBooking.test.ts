import { beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { availabilityRules, blockedDates, bookings, checkoutSessions } from "@/lib/db/schema";
import { truncateTestTables } from "@/test/dbHelpers";
import { BOOKING_TIMEZONE } from "@/lib/bookingConfig";
import { dateStringInTimeZone, dayOfWeekForDateString, zonedTimeToUtc } from "@/lib/timezone";
import { getAvailableSlots } from "@/lib/availability";
import { cancelBooking } from "@/lib/bookingCancellation";
import { createManualBooking, markBookingPaidOffsite, type ManualBookingInput } from "./manualBooking";

// Nothing here reaches Stripe, Zoom, Google or a real inbox.
const sendEmailMock = vi.hoisted(() => vi.fn(async (_input: { to: string; subject: string; html: string }) => ({ success: true as const })));
vi.mock("@/lib/email", () => ({ sendEmail: sendEmailMock }));
const stripeMock = vi.hoisted(() => ({
  checkout: { sessions: { retrieve: vi.fn(), expire: vi.fn() } },
  refunds: { create: vi.fn() },
}));
vi.mock("@/lib/stripe", () => ({ getStripe: () => stripeMock }));
vi.mock("@/lib/video/zoom", () => ({ deleteZoomMeeting: vi.fn(), createZoomMeeting: vi.fn(), isZoomConfigured: () => false }));
vi.mock("@/lib/video/googleMeet", () => ({
  deleteGoogleMeetEvent: vi.fn(),
  createGoogleMeetMeeting: vi.fn(),
  isGoogleMeetConfigured: async () => false,
}));

// Two days out: inside the booking window and well past the minimum notice.
const day = dateStringInTimeZone(new Date(Date.now() + 2 * 86_400_000), BOOKING_TIMEZONE);
const at = (minutes: number) => zonedTimeToUtc(day, minutes, BOOKING_TIMEZONE).toISOString();

function input(overrides: Partial<ManualBookingInput> = {}): ManualBookingInput {
  return {
    sessionType: "training_session",
    date: day,
    startMinutes: 10 * 60,
    durationMinutes: 60,
    clientName: "Ana Lopez",
    clientEmail: "Ana@Example.com",
    meetingFormat: "in_person",
    payment: { kind: "offsite", amountCents: 12000 },
    emailClient: true,
    confirmIssues: false,
    ...overrides,
  };
}

beforeEach(async () => {
  await truncateTestTables();
  vi.clearAllMocks();
  // Open 9 AM – 5 PM on the test day.
  await db.insert(availabilityRules).values({ dayOfWeek: dayOfWeekForDateString(day), startMinutes: 540, endMinutes: 1020, active: true });
});

describe("createManualBooking", () => {
  it("books it, takes the time off the booking page, and records the off-site payment", async () => {
    const before = (await getAvailableSlots("training_session")).find((d) => d.date === day)?.slots ?? [];
    expect(before).toContain(at(600));

    const r = await createManualBooking(input());
    expect(r).toMatchObject({ ok: true, clientEmailed: true });
    if (!r.ok) return;

    const [b] = await db.select().from(bookings).where(eq(bookings.id, r.bookingId));
    expect(b).toMatchObject({ status: "confirmed", source: "admin", manualPayment: "offsite", clientEmail: "ana@example.com" });

    const after = (await getAvailableSlots("training_session")).find((d) => d.date === day)?.slots ?? [];
    expect(after).not.toContain(at(600));
    expect(after).toContain(at(660));

    const [pay] = await db.select().from(checkoutSessions).where(eq(checkoutSessions.bookingId, r.bookingId));
    expect(pay).toMatchObject({ kind: "offsite", status: "completed", amountCents: 12000 });
    expect(pay.stripeCheckoutSessionId).toMatch(/^offsite_[0-9a-f-]{36}$/);

    expect(sendEmailMock).toHaveBeenCalledTimes(1);
    expect(sendEmailMock.mock.calls[0][0].to).toBe("ana@example.com");
    expect(sendEmailMock.mock.calls[0][0].html).toContain("questionnaire");
    expect(sendEmailMock.mock.calls[0][0].html).toContain("at least 24 hours before");
  });

  it("leaves the cancellation policy out of a free session's email", async () => {
    await createManualBooking(input({ payment: { kind: "free" } }));
    expect(sendEmailMock.mock.calls[0][0].html).not.toContain("charged in full");
  });

  it("warns about times outside hours, blocked time and overlaps, and books anyway when confirmed", async () => {
    await createManualBooking(input({ clientEmail: "first@example.com", payment: { kind: "free" } }));
    await db.insert(blockedDates).values({ date: day, startMinutes: 1020, endMinutes: 1140, reason: "Dentist" });

    const warn = await createManualBooking(input({ startMinutes: 10 * 60 + 30 }));
    expect(warn).toMatchObject({ ok: false, status: 409 });
    expect(!warn.ok && "issues" in warn && warn.issues.map((i) => i.kind)).toEqual(["overlap"]);

    const late = await createManualBooking(input({ startMinutes: 17 * 60 }));
    expect(!late.ok && "issues" in late && late.issues.map((i) => i.kind).sort()).toEqual(["blocked", "outside_hours"]);

    const forced = await createManualBooking(input({ startMinutes: 17 * 60, confirmIssues: true }));
    expect(forced).toMatchObject({ ok: true });
  });

  it("refuses a second booking at exactly the same start time", async () => {
    await createManualBooking(input({ payment: { kind: "unpaid" } }));
    const r = await createManualBooking(input({ clientEmail: "other@example.com", confirmIssues: true }));
    expect(r).toMatchObject({ ok: false, status: 409, error: expect.stringContaining("exactly this time") });
    // The failed attempt left no stray payment behind.
    expect(await db.select().from(checkoutSessions)).toHaveLength(0);
  });

  it("logs a past session without emailing anyone", async () => {
    const yesterday = dateStringInTimeZone(new Date(Date.now() - 86_400_000), BOOKING_TIMEZONE);
    const r = await createManualBooking(input({ date: yesterday, confirmIssues: true }));
    expect(r).toMatchObject({ ok: true, clientEmailed: false });
    expect(sendEmailMock).not.toHaveBeenCalled();
  });
});

describe("markBookingPaidOffsite", () => {
  it("records the payment once", async () => {
    const r = await createManualBooking(input({ payment: { kind: "unpaid" }, emailClient: false }));
    if (!r.ok) throw new Error("setup failed");

    expect(await markBookingPaidOffsite(r.bookingId, 9500)).toEqual({ ok: true });
    expect(await markBookingPaidOffsite(r.bookingId, 9500)).toMatchObject({ ok: false, status: 409 });

    const pays = await db.select().from(checkoutSessions).where(eq(checkoutSessions.bookingId, r.bookingId));
    expect(pays).toHaveLength(1);
    expect(pays[0]).toMatchObject({ kind: "offsite", amountCents: 9500 });
  });

  it("won't touch a booking the client made on the site", async () => {
    const [b] = await db
      .insert(bookings)
      .values({
        sessionType: "training_session",
        scheduledStart: new Date(at(600)),
        scheduledEnd: new Date(at(660)),
        clientName: "Site Client",
        clientEmail: "site@example.com",
        status: "confirmed",
      })
      .returning();
    expect(await markBookingPaidOffsite(b.id, 100)).toMatchObject({ ok: false, status: 409 });
  });
});

describe("cancelling a booking paid off-site", () => {
  it("never calls Stripe to refund it", async () => {
    const r = await createManualBooking(input({ emailClient: false }));
    if (!r.ok) throw new Error("setup failed");
    const c = await cancelBooking(r.bookingId, { notifyClient: false, refund: true });
    expect(c).toMatchObject({ ok: true, cancelled: true, refund: { status: "offsite" } });
    expect(stripeMock.refunds.create).not.toHaveBeenCalled();
    const [b] = await db.select().from(bookings).where(eq(bookings.id, r.bookingId));
    expect(b.cancelledAt).toBeInstanceOf(Date);
  });
});
