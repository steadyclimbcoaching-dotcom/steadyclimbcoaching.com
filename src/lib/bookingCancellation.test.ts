import { beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { bookings, checkoutSessions, notificationFailures } from "@/lib/db/schema";
import { truncateTestTables } from "@/test/dbHelpers";
import { cancelBooking } from "./bookingCancellation";

// Nothing here reaches Stripe, Zoom, Google or a real inbox.
const sendEmailMock = vi.hoisted(() => vi.fn(async (_input: { to: string; subject: string; html: string }) => ({ success: true as const })));
vi.mock("@/lib/email", () => ({ sendEmail: sendEmailMock }));

const stripeMock = vi.hoisted(() => ({
  checkout: {
    sessions: {
      retrieve: vi.fn(async () => ({ payment_intent: "pi_test_123" })),
      expire: vi.fn(async () => ({})),
    },
  },
  refunds: {
    create: vi.fn(async () => ({ id: "re_test_1", amount: 9500, currency: "usd", status: "succeeded" })),
  },
}));
vi.mock("@/lib/stripe", () => ({ getStripe: () => stripeMock }));

const deleteZoomMock = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("@/lib/video/zoom", () => ({ deleteZoomMeeting: deleteZoomMock }));
const deleteGoogleMock = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("@/lib/video/googleMeet", () => ({ deleteGoogleMeetEvent: deleteGoogleMock }));

const start = new Date("2030-01-15T15:00:00.000Z");

async function seedBooking(overrides: Partial<typeof bookings.$inferInsert> = {}) {
  const [b] = await db
    .insert(bookings)
    .values({
      sessionType: "training_session",
      scheduledStart: start,
      scheduledEnd: new Date(start.getTime() + 60 * 60_000),
      clientName: "Ana Lopez",
      clientEmail: "ana@example.com",
      status: "confirmed",
      videoProvider: "zoom",
      videoMeetingId: "zm_1",
      ...overrides,
    })
    .returning();
  return b;
}

async function seedPayment(bookingId: number, overrides: Partial<typeof checkoutSessions.$inferInsert> = {}) {
  await db.insert(checkoutSessions).values({
    stripeCheckoutSessionId: `cs_test_${bookingId}`,
    clientEmail: "ana@example.com",
    kind: "one_time_session",
    status: "completed",
    bookingId,
    amountCents: 9500,
    currency: "usd",
    ...overrides,
  });
}

const emailsTo = (to: string) => sendEmailMock.mock.calls.map((c) => c[0]).filter((e) => e.to === to);

beforeEach(async () => {
  await truncateTestTables();
  vi.clearAllMocks();
});

describe("cancelBooking", () => {
  it("cancels, removes the meeting, emails the client and the inbox", async () => {
    const b = await seedBooking();
    const r = await cancelBooking(b.id, { notifyClient: true, refund: false });

    expect(r).toMatchObject({ ok: true, cancelled: true, refund: { status: "not_requested" }, clientEmailed: true });
    const [row] = await db.select().from(bookings).where(eq(bookings.id, b.id));
    expect(row.status).toBe("cancelled");
    expect(deleteZoomMock).toHaveBeenCalledWith("zm_1");
    expect(emailsTo("ana@example.com")).toHaveLength(1);
    expect(emailsTo("ana@example.com")[0].html).not.toContain("refunded");
    expect(emailsTo("info@steadyclimbcoaching.com")).toHaveLength(1);
  });

  it("refunds the full payment once and says so in the email", async () => {
    const b = await seedBooking();
    await seedPayment(b.id);
    const r = await cancelBooking(b.id, { notifyClient: true, refund: true });

    expect(r).toMatchObject({ ok: true, refund: { status: "refunded", amountCents: 9500 } });
    expect(stripeMock.refunds.create).toHaveBeenCalledWith(
      expect.objectContaining({ payment_intent: "pi_test_123" }),
      { idempotencyKey: `refund-booking-${b.id}` },
    );
    const [pay] = await db.select().from(checkoutSessions).where(eq(checkoutSessions.bookingId, b.id));
    expect(pay).toMatchObject({ refundedCents: 9500, stripeRefundId: "re_test_1" });
    expect(emailsTo("ana@example.com")[0].html).toContain("refunded your payment of $95.00");

    // A second click refunds nothing more.
    const again = await cancelBooking(b.id, { notifyClient: true, refund: true });
    expect(again).toMatchObject({ ok: true, cancelled: false, refund: { status: "already_refunded" } });
    expect(stripeMock.refunds.create).toHaveBeenCalledTimes(1);
  });

  it("keeps the booking cancelled when the refund fails, and lets it be retried", async () => {
    const b = await seedBooking();
    await seedPayment(b.id);
    stripeMock.refunds.create.mockRejectedValueOnce(new Error("card_declined"));

    const r = await cancelBooking(b.id, { notifyClient: false, refund: true });
    expect(r).toMatchObject({ ok: true, cancelled: true, refund: { status: "failed", error: "card_declined" } });
    const [row] = await db.select().from(bookings).where(eq(bookings.id, b.id));
    expect(row.status).toBe("cancelled");

    const retry = await cancelBooking(b.id, { notifyClient: false, refund: true });
    expect(retry).toMatchObject({ ok: true, cancelled: false, refund: { status: "refunded" } });
  });

  it("expires the open checkout when cancelling an unpaid booking", async () => {
    const b = await seedBooking({ status: "pending_payment", videoMeetingId: null });
    await seedPayment(b.id, { status: "pending", amountCents: null });

    const r = await cancelBooking(b.id, { notifyClient: false, refund: true });
    expect(r).toMatchObject({ ok: true, cancelled: true, refund: { status: "nothing_to_refund" } });
    expect(stripeMock.checkout.sessions.expire).toHaveBeenCalledWith(`cs_test_${b.id}`);
    expect(stripeMock.refunds.create).not.toHaveBeenCalled();
  });

  it("won't cancel an expired booking", async () => {
    const b = await seedBooking({ status: "expired" });
    const r = await cancelBooking(b.id, { notifyClient: true, refund: false });
    expect(r).toMatchObject({ ok: false, status: 409 });
    expect(sendEmailMock).not.toHaveBeenCalled();
  });

  it("still cancels when the video provider is down", async () => {
    deleteZoomMock.mockRejectedValueOnce(new Error("zoom 500"));
    const b = await seedBooking();
    const r = await cancelBooking(b.id, { notifyClient: false, refund: false });
    expect(r).toMatchObject({ ok: true, cancelled: true });
    expect(await db.select().from(notificationFailures)).toHaveLength(0);
  });
});
