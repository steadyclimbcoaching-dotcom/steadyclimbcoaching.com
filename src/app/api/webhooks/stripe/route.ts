import { NextRequest, NextResponse } from "next/server";
import { createsMeetingLink } from "@/lib/meetingFormat";
import { after } from "next/server";
import Stripe from "stripe";
import { getStripe } from "@/lib/stripe";
import { db } from "@/lib/db";
import { bookings, checkoutSessions, processedWebhookEvents } from "@/lib/db/schema";
import { eq, and, ne, inArray } from "drizzle-orm";
import { sendEmail } from "@/lib/email";
import { notifyOwnerOfBooking } from "@/lib/ownerNotifications";
import { recordNotificationFailure } from "@/lib/notificationFailures";
import { bookingConfirmationEmailHtml, questionnaireUrlFor } from "@/lib/bookingEmails";
import { createZoomMeeting } from "@/lib/video/zoom";
import { createGoogleMeetMeeting } from "@/lib/video/googleMeet";
import { getPricingConfig } from "@/lib/pricing";

const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET;

// Stripe webhook (Phase 2, prompt.md) — source of truth for whether a
// session actually got paid, not the client-side redirect. One-time
// payments only now — Monthly Membership (subscription + free trial) has
// been removed, so there's no subscription lifecycle to track here anymore.
// Two-layer idempotency (Reliability Patterns): dedupe on Stripe's event id
// (processedWebhookEvents), AND guard the actual checkoutSessions status
// update with `status != 'completed'` so a retried delivery is a no-op, not
// a duplicate confirmation email. When the completed checkout is tied to a
// booking (the self-built calendar's paid training_session flow), this is
// also the moment the booking itself flips 'pending_payment' → 'confirmed'
// and the video meeting actually gets created — never earlier, so an
// abandoned checkout never creates a Zoom/Meet meeting for nothing.
export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("stripe-signature");

  if (!WEBHOOK_SECRET || !signature) {
    return NextResponse.json({ error: "webhook not configured" }, { status: 503 });
  }

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(
      rawBody,
      signature,
      WEBHOOK_SECRET,
    );
  } catch (err) {
    console.error("[stripe-webhook] signature verification failed:", err);
    return NextResponse.json({ error: "invalid signature" }, { status: 400 });
  }

  try {
    await db.insert(processedWebhookEvents).values({
      id: event.id,
      source: "stripe",
    });
  } catch {
    // Unique constraint violation = already processed, genuine no-op.
    return NextResponse.json({ received: true, duplicate: true });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;

    const updated = await db
      .update(checkoutSessions)
      .set({
        status: "completed",
        completedAt: new Date(),
        stripeCustomerId:
          typeof session.customer === "string" ? session.customer : null,
        amountCents: session.amount_total,
        currency: session.currency,
      })
      // Second idempotency layer: only apply if not already completed.
      .where(
        and(
          eq(checkoutSessions.stripeCheckoutSessionId, session.id),
          ne(checkoutSessions.status, "completed"),
        ),
      )
      .returning();

    if (updated.length > 0) {
      const record = updated[0];

      after(async () => {
        if (record.bookingId) {
          await confirmBookingAndNotify(record.bookingId, record.clientEmail);
          return;
        }

        // Manual/fallback checkout path (no linked booking row) — see
        // api/checkout/route.ts.
        const result = await sendEmail({
          to: record.clientEmail,
          subject: "You're confirmed!",
          html: `<p>Your session is confirmed. Looking forward to it.</p>`,
        });
        if (!result.success) {
          console.error(
            `[stripe-webhook] Confirmation email failed for ${record.clientEmail}:`,
            result.error,
          );
          await recordNotificationFailure({
            context: "checkout_confirmation",
            recipientEmail: record.clientEmail,
            errorMessage: result.error ?? "unknown error",
          });
        }
      });
    }
  }

  return NextResponse.json({ received: true });
}

async function confirmBookingAndNotify(bookingId: number, clientEmail: string) {
  // Status-guarded, same pattern as the checkoutSessions update above — a
  // retried webhook delivery must not re-run meeting creation or send a
  // second confirmation email.
  const updated = await db
    .update(bookings)
    .set({ status: "confirmed" })
    // Never 'cancelled': Richard cancelled it, so a late payment must not
    // bring it back (and possibly double-book the freed slot).
    .where(and(eq(bookings.id, bookingId), inArray(bookings.status, ["pending_payment", "expired"])))
    .returning();

  if (updated.length === 0) {
    const [current] = await db.select({ status: bookings.status }).from(bookings).where(eq(bookings.id, bookingId));
    if (current?.status === "cancelled") {
      // Paid for a booking that had already been cancelled: surface it so
      // Richard can refund it from the admin.
      console.error(`[stripe-webhook] payment completed for cancelled booking ${bookingId}`);
      await recordNotificationFailure({
        context: "paid_after_cancel",
        recipientEmail: clientEmail,
        errorMessage: `Payment went through for booking #${bookingId} after it was cancelled. Refund it from the Bookings page.`,
        bookingId,
      });
    }
    return; // already confirmed, or cancelled (handled above)
  }
  const booking = updated[0];

  let joinUrl = booking.videoJoinUrl;
  if (!joinUrl && createsMeetingLink(booking.videoProvider)) {
    try {
      const durationMinutes = Math.round(
        (booking.scheduledEnd.getTime() - booking.scheduledStart.getTime()) / 60_000,
      );
      const meeting =
        booking.videoProvider === "zoom"
          ? await createZoomMeeting({
              topic: `Training Session — ${booking.clientName}`,
              startTime: booking.scheduledStart,
              durationMinutes,
            })
          : await createGoogleMeetMeeting({
              summary: `Training Session — ${booking.clientName}`,
              startTime: booking.scheduledStart,
              endTime: booking.scheduledEnd,
              attendeeEmail: booking.clientEmail,
            });
      joinUrl = meeting.joinUrl;
      await db
        .update(bookings)
        .set({ videoJoinUrl: meeting.joinUrl, videoMeetingId: meeting.meetingId })
        .where(eq(bookings.id, bookingId));
    } catch (err) {
      // Never fail confirmation over a video-link failure — payment already
      // cleared, the client is genuinely booked (Reliability Patterns:
      // honest degradation, not a silently lost booking).
      console.error(`[stripe-webhook] video meeting creation failed for booking ${bookingId}:`, err);
    }
  }

  const pricing = await getPricingConfig();
  const result = await sendEmail({
    to: clientEmail,
    subject: "You're confirmed — training session",
    html: bookingConfirmationEmailHtml({
      clientName: booking.clientName,
      start: booking.scheduledStart,
      label: pricing.label,
      joinUrl,
      meetingFormat: booking.videoProvider,
      questionnaireUrl: questionnaireUrlFor(clientEmail, bookingId),
      cancellationPolicy: true,
    }),
  });
  if (!result.success) {
    console.error(`[stripe-webhook] Confirmation email failed for booking ${bookingId}:`, result.error);
    await recordNotificationFailure({
      context: "booking_confirmation",
      recipientEmail: clientEmail,
      errorMessage: result.error ?? "unknown error",
      bookingId,
    });
  }
  await notifyOwnerOfBooking({
    event: "booked",
    clientName: booking.clientName,
    clientEmail,
    label: pricing.label,
    start: booking.scheduledStart,
    meetingFormat: booking.videoProvider,
    note: "Paid in full through Stripe.",
  });
}
