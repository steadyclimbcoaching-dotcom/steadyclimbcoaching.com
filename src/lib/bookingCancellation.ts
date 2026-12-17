import { and, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { bookings, checkoutSessions } from "@/lib/db/schema";
import { getStripe } from "@/lib/stripe";
import { IS_DEMO } from "@/lib/brand";
import { getSessionTypes, isSessionTypeKey } from "@/lib/bookingConfig";
import { sendEmail } from "@/lib/email";
import { cancellationEmailHtml } from "@/lib/bookingEmails";
import { recordNotificationFailure } from "@/lib/notificationFailures";
import { notifyOwnerOfBooking } from "@/lib/ownerNotifications";
import { deleteZoomMeeting } from "@/lib/video/zoom";
import { deleteGoogleMeetEvent } from "@/lib/video/googleMeet";

export interface CancelOptions {
  notifyClient: boolean;
  refund: boolean;
}

export type CancelResult =
  | {
      ok: true;
      cancelled: boolean; // false when it was already cancelled (refund-only retry)
      refund: { status: "refunded"; amountCents: number; currency: string } | { status: "not_requested" | "nothing_to_refund" | "already_refunded" | "offsite" } | { status: "failed"; error: string };
      clientEmailed: boolean;
    }
  | { ok: false; status: number; error: string };

/**
 * Cancels a booking from the admin and, optionally, refunds it and emails
 * the client. Safe to call again on an already-cancelled booking: it then
 * only retries a refund that hadn't gone through.
 *
 * Order matters: the status change comes first (status-guarded, so two
 * clicks can't both "win"), which frees the slot immediately. Everything
 * after it is best-effort and reported back rather than undoing the cancel:
 * a booking Richard meant to cancel stays cancelled even if Zoom or Stripe
 * is down.
 */
export async function cancelBooking(bookingId: number, opts: CancelOptions): Promise<CancelResult> {
  const [booking] = await db.select().from(bookings).where(eq(bookings.id, bookingId));
  if (!booking) return { ok: false, status: 404, error: "Booking not found." };

  let cancelled = false;
  if (booking.status === "pending_payment" || booking.status === "confirmed") {
    const updated = await db
      .update(bookings)
      .set({ status: "cancelled", cancelledAt: new Date() })
      .where(and(eq(bookings.id, bookingId), inArray(bookings.status, ["pending_payment", "confirmed"])))
      .returning({ id: bookings.id });
    cancelled = updated.length > 0;
  }
  if (!cancelled && booking.status !== "cancelled") {
    // Expired, or changed under us by a concurrent request.
    const [now] = await db.select({ status: bookings.status }).from(bookings).where(eq(bookings.id, bookingId));
    if (now?.status !== "cancelled") {
      return { ok: false, status: 409, error: `This booking is ${now?.status ?? booking.status} and can't be cancelled.` };
    }
  }

  if (cancelled) {
    await removeVideoMeeting(booking);
    if (booking.status === "pending_payment") await expireOpenCheckouts(bookingId);
  }

  const refund = opts.refund ? await refundBooking(bookingId) : ({ status: "not_requested" } as const);

  const sessionTypes = await getSessionTypes();
  const label = isSessionTypeKey(booking.sessionType) ? sessionTypes[booking.sessionType].label : "session";

  let clientEmailed = false;
  // Only on the first cancel, or when a retry is what finally refunds them.
  if (opts.notifyClient && (cancelled || refund.status === "refunded")) {
    const result = await sendEmail({
      to: booking.clientEmail,
      subject: refund.status === "refunded" && !cancelled ? "Your refund is on its way" : `Cancelled: your ${label}`,
      html: cancellationEmailHtml({
        clientName: booking.clientName,
        start: booking.scheduledStart,
        label,
        refund: refund.status === "refunded" ? { amountCents: refund.amountCents, currency: refund.currency } : undefined,
      }),
    });
    clientEmailed = result.success;
    if (!result.success) {
      await recordNotificationFailure({
        context: "booking_cancellation",
        recipientEmail: booking.clientEmail,
        errorMessage: result.error ?? "unknown error",
        bookingId,
      });
    }
  }

  if (cancelled) {
    await notifyOwnerOfBooking({
      event: "cancelled",
      clientName: booking.clientName,
      clientEmail: booking.clientEmail,
      label,
      start: booking.scheduledStart,
      meetingFormat: booking.videoProvider,
      note:
        refund.status === "refunded"
          ? `Refunded ${(refund.amountCents / 100).toFixed(2)} ${refund.currency.toUpperCase()}.`
          : refund.status === "failed"
            ? `Refund failed: ${refund.error}`
            : undefined,
    });
  }

  return { ok: true, cancelled, refund, clientEmailed };
}

async function removeVideoMeeting(booking: typeof bookings.$inferSelect) {
  if (!booking.videoMeetingId) return;
  try {
    if (booking.videoProvider === "zoom") await deleteZoomMeeting(booking.videoMeetingId);
    else if (booking.videoProvider === "google_meet") await deleteGoogleMeetEvent(booking.videoMeetingId);
  } catch (err) {
    // The booking is cancelled either way; a leftover meeting is harmless.
    console.error(`[cancel] couldn't remove the video meeting for booking ${booking.id}:`, err);
  }
}

// A pending booking still has a live Stripe Checkout page. Expire it so the
// client can't pay for a booking that no longer exists.
async function expireOpenCheckouts(bookingId: number) {
  const open = await db
    .select()
    .from(checkoutSessions)
    .where(and(eq(checkoutSessions.bookingId, bookingId), eq(checkoutSessions.status, "pending")));
  for (const c of open) {
    try {
      await getStripe().checkout.sessions.expire(c.stripeCheckoutSessionId);
      await db.update(checkoutSessions).set({ status: "expired" }).where(eq(checkoutSessions.id, c.id));
    } catch (err) {
      // Already expired or completed on Stripe's side: the webhook's
      // cancelled-booking guard covers a payment that still slips through.
      console.error(`[cancel] couldn't expire checkout ${c.stripeCheckoutSessionId}:`, err);
    }
  }
}

type RefundOutcome = Extract<CancelResult, { ok: true }>["refund"];

async function refundBooking(bookingId: number): Promise<RefundOutcome> {
  const [paid] = await db
    .select()
    .from(checkoutSessions)
    .where(and(eq(checkoutSessions.bookingId, bookingId), eq(checkoutSessions.status, "completed")));
  if (!paid) return { status: "nothing_to_refund" };
  if (paid.refundedAt) return { status: "already_refunded" };
  // Cash, Venmo and the like never went through Stripe: Richard pays it back
  // himself, so there's nothing to call.
  if (paid.kind === "offsite") return { status: "offsite" };

  // The demo's payments never touched Stripe: record the refund only.
  if (IS_DEMO) {
    const amountCents = paid.amountCents ?? 0;
    await db
      .update(checkoutSessions)
      .set({ refundedCents: amountCents, refundedAt: new Date(), stripeRefundId: `re_demo_${paid.id}` })
      .where(and(eq(checkoutSessions.id, paid.id), isNull(checkoutSessions.refundedAt)));
    return { status: "refunded", amountCents, currency: paid.currency ?? "usd" };
  }

  try {
    const stripe = getStripe();
    const session = await stripe.checkout.sessions.retrieve(paid.stripeCheckoutSessionId);
    const paymentIntent = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;
    if (!paymentIntent) return { status: "failed", error: "Stripe has no payment on record for this checkout." };

    // Full refund. The idempotency key makes a double-click or a retry
    // return the same refund instead of creating a second one.
    const refund = await stripe.refunds.create(
      { payment_intent: paymentIntent, reason: "requested_by_customer", metadata: { bookingId: String(bookingId) } },
      { idempotencyKey: `refund-booking-${bookingId}` },
    );
    if (refund.status === "failed" || refund.status === "canceled") {
      return { status: "failed", error: `Stripe reported the refund as ${refund.status}.` };
    }

    await db
      .update(checkoutSessions)
      .set({ refundedCents: refund.amount, refundedAt: new Date(), stripeRefundId: refund.id })
      .where(and(eq(checkoutSessions.id, paid.id), isNull(checkoutSessions.refundedAt)));
    return { status: "refunded", amountCents: refund.amount, currency: refund.currency };
  } catch (err) {
    console.error(`[cancel] refund failed for booking ${bookingId}:`, err);
    return { status: "failed", error: err instanceof Error ? err.message : "unknown error" };
  }
}
