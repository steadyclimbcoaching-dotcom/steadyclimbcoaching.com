import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { bookings, checkoutSessions, notificationFailures } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { getStripe } from "@/lib/stripe";
import { truncateTestTables } from "@/test/dbHelpers";
import { flushAfterCallbacks } from "@/test/afterMock";

vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  const { mockAfter } = await import("@/test/afterMock");
  return { ...actual, after: mockAfter };
});

type SendEmailInput = { to: string; subject: string; html: string };
type SendEmailResult = { success: boolean; provider: "resend" | "sendgrid" | "none"; error?: string };
// Typed via a real (unused-at-runtime) parameter so mock.calls[0][0] below
// is inferred as SendEmailInput instead of `never` — vi.fn() alone infers
// solely from the implementation, which takes no arguments. The return type
// is widened past the default-implementation's literal "resend" so
// mockResolvedValueOnce can return a "none"/failure result in other tests.
const sendEmailMock = vi.hoisted(() =>
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- see comment above
  vi.fn((...args: [SendEmailInput]): Promise<SendEmailResult> =>
    Promise.resolve({ success: true, provider: "resend" }),
  ),
);
vi.mock("@/lib/email", () => ({ sendEmail: sendEmailMock }));

const createZoomMeetingMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/video/zoom", () => ({ createZoomMeeting: createZoomMeetingMock }));

const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET!;

function signedRequest(payloadObject: unknown) {
  const payload = JSON.stringify(payloadObject);
  const header = getStripe().webhooks.generateTestHeaderString({
    payload,
    secret: WEBHOOK_SECRET,
  });
  return new NextRequest("http://localhost/api/webhooks/stripe", {
    method: "POST",
    headers: { "stripe-signature": header },
    body: payload,
  });
}

async function seedPendingBooking(videoProvider: string | null = null) {
  const [booking] = await db
    .insert(bookings)
    .values({
      sessionType: "training_session",
      scheduledStart: new Date("2026-09-15T18:00:00.000Z"),
      scheduledEnd: new Date("2026-09-15T19:00:00.000Z"),
      clientName: "Paying Client",
      clientEmail: "paying-client@example.com",
      status: "pending_payment",
      videoProvider,
    })
    .returning();
  await db.insert(checkoutSessions).values({
    stripeCheckoutSessionId: "cs_test_webhook_123",
    clientEmail: "paying-client@example.com",
    kind: "one_time_session",
    status: "pending",
    bookingId: booking.id,
  });
  return booking;
}

const completedCheckoutEvent = {
  id: "evt_test_webhook_123",
  object: "event",
  type: "checkout.session.completed",
  data: {
    object: {
      id: "cs_test_webhook_123",
      object: "checkout.session",
      customer: "cus_test_123",
      amount_total: 15000,
      currency: "usd",
    },
  },
};

beforeEach(async () => {
  await truncateTestTables();
  vi.clearAllMocks();
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("POST /api/webhooks/stripe", () => {
  it("confirms the booking, sends the confirmation email, and is a no-op on replay", async () => {
    const booking = await seedPendingBooking();
    const { POST } = await import("./route");

    const res = await POST(signedRequest(completedCheckoutEvent));
    await flushAfterCallbacks();

    expect(res.status).toBe(200);

    const [checkout] = await db
      .select()
      .from(checkoutSessions)
      .where(eq(checkoutSessions.stripeCheckoutSessionId, "cs_test_webhook_123"));
    expect(checkout.status).toBe("completed");
    expect(checkout.stripeCustomerId).toBe("cus_test_123");
    expect(checkout.completedAt).not.toBeNull();
    // What Stripe actually charged is recorded for the revenue KPIs.
    expect(checkout.amountCents).toBe(15000);
    expect(checkout.currency).toBe("usd");

    const [confirmedBooking] = await db.select().from(bookings).where(eq(bookings.id, booking.id));
    expect(confirmedBooking.status).toBe("confirmed");

    // The client's confirmation first, then a notice to the business inbox
    // and the trainer address.
    expect(sendEmailMock).toHaveBeenCalledTimes(3);
    const emailArgs = sendEmailMock.mock.calls[0][0];
    expect(emailArgs.to).toBe("paying-client@example.com");
    expect(emailArgs.html).toContain(`/questionnaire?email=paying-client%40example.com&booking=${booking.id}`);
    const notices = sendEmailMock.mock.calls.slice(1).map((c) => c[0]);
    expect(notices.map((n) => n.to)).toContain("info@steadyclimbcoaching.com");
    expect(notices[0].subject).toMatch(/^New booking:/);

    // Second layer of idempotency: dedupe on Stripe's own event id. A
    // retried delivery of the identical event must be a genuine no-op, not
    // a second confirmation email or a re-run of meeting creation.
    const replayRes = await POST(signedRequest(completedCheckoutEvent));
    await flushAfterCallbacks();
    const replayBody = await replayRes.json();

    expect(replayRes.status).toBe(200);
    expect(replayBody).toEqual({ received: true, duplicate: true });
    expect(sendEmailMock).toHaveBeenCalledTimes(3); // nothing more on replay
  });

  it("still confirms the booking and sends the email when video-meeting creation fails", async () => {
    createZoomMeetingMock.mockRejectedValueOnce(new Error("Zoom API unreachable"));
    const booking = await seedPendingBooking("zoom");
    const { POST } = await import("./route");

    const res = await POST(signedRequest(completedCheckoutEvent));
    await flushAfterCallbacks();

    expect(res.status).toBe(200);
    expect(createZoomMeetingMock).toHaveBeenCalledTimes(1);

    const [confirmedBooking] = await db.select().from(bookings).where(eq(bookings.id, booking.id));
    // Payment already cleared — a video-link failure must never undo or
    // block the confirmation (Reliability Patterns: honest degradation).
    expect(confirmedBooking.status).toBe("confirmed");
    expect(confirmedBooking.videoJoinUrl).toBeNull();

    const emailArgs = sendEmailMock.mock.calls[0][0];
    expect(emailArgs.to).toBe("paying-client@example.com");
  });

  it("never revives a booking Richard cancelled, and flags the payment for a refund", async () => {
    const booking = await seedPendingBooking();
    await db.update(bookings).set({ status: "cancelled" }).where(eq(bookings.id, booking.id));
    const { POST } = await import("./route");

    const res = await POST(signedRequest(completedCheckoutEvent));
    await flushAfterCallbacks();
    expect(res.status).toBe(200);

    const [row] = await db.select().from(bookings).where(eq(bookings.id, booking.id));
    expect(row.status).toBe("cancelled");
    expect(sendEmailMock).not.toHaveBeenCalled();
    const failures = await db.select().from(notificationFailures);
    expect(failures).toMatchObject([{ context: "paid_after_cancel", bookingId: booking.id }]);
  });

  it("records a notification failure the trainer can see when the email double-fails", async () => {
    sendEmailMock.mockResolvedValueOnce({
      success: false,
      provider: "none",
      error: "Resend: no key; SendGrid: no key",
    });
    const booking = await seedPendingBooking();
    const { POST } = await import("./route");

    const res = await POST(signedRequest(completedCheckoutEvent));
    await flushAfterCallbacks();
    expect(res.status).toBe(200);

    const failures = await db.select().from(notificationFailures);
    expect(failures).toHaveLength(1);
    expect(failures[0].context).toBe("booking_confirmation");
    expect(failures[0].recipientEmail).toBe("paying-client@example.com");
    expect(failures[0].bookingId).toBe(booking.id);
    expect(failures[0].acknowledgedAt).toBeNull();
  });
});
