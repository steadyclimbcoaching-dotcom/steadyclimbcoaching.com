import { NextRequest, NextResponse } from "next/server";
import { after } from "next/server";
import { z } from "zod";
import { MEETING_FORMATS, type MeetingFormat } from "@/lib/meetingFormat";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { bookings, checkoutSessions } from "@/lib/db/schema";
import { isSlotAvailable } from "@/lib/availability";
import { getSessionTypes } from "@/lib/bookingConfig";
import { getStripe } from "@/lib/stripe";
import { IS_DEMO } from "@/lib/brand";
import { randomBytes } from "node:crypto";
import { getPricingConfig } from "@/lib/pricing";
import { sendEmail } from "@/lib/email";
import { notifyOwnerOfBooking } from "@/lib/ownerNotifications";
import { recordNotificationFailure } from "@/lib/notificationFailures";
import { bookingConfirmationEmailHtml } from "@/lib/bookingEmails";
import { isZoomConfigured } from "@/lib/video/zoom";
import { isGoogleMeetConfigured } from "@/lib/video/googleMeet";
import { createVideoMeetingIfNeeded } from "@/lib/video/createMeeting";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

const bodySchema = z.object({
  type: z.enum(["discovery_call", "training_session"]),
  startTime: z.string(),
  clientName: z.string().min(1).max(200),
  clientEmail: z.email(),
  videoProvider: z.enum(MEETING_FORMATS).optional(),
});

// The self-built booking calendar (replaces Calendly). Availability is
// checked before payment for training_session, not after — the row is
// inserted (reserving the slot via the DB's partial unique index) BEFORE
// Stripe is ever involved, then confirmed by the webhook once payment
// actually clears (see api/webhooks/stripe/route.ts). discovery_call is
// free and confirms immediately.
export async function POST(req: NextRequest) {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid payload" }, { status: 400 });
  }
  const { type, startTime, clientName, clientEmail, videoProvider } = parsed.data;

  const check = await isSlotAvailable(type, startTime);
  if (!check.ok) {
    return NextResponse.json({ error: check.reason }, { status: 409 });
  }
  const start = new Date(startTime);
  const sessionTypes = await getSessionTypes();

  // Coaching is online only — anything other than a connected provider
  // (including a stale "in_person" from an old page) becomes "online".
  let videoProviderToStore: MeetingFormat = "online";
  if (videoProvider === "zoom" && isZoomConfigured()) videoProviderToStore = "zoom";
  else if (videoProvider === "google_meet" && (await isGoogleMeetConfigured())) videoProviderToStore = "google_meet";

  if (type === "discovery_call") {
    let inserted;
    try {
      inserted = await db
        .insert(bookings)
        .values({
          sessionType: type,
          scheduledStart: start,
          scheduledEnd: check.end,
          clientName,
          clientEmail,
          status: "confirmed",
          videoProvider: videoProviderToStore,
        })
        .returning();
    } catch {
      // Unique-index conflict — someone else took the slot between our
      // pre-check and the insert (Reliability Patterns: the DB constraint,
      // not the pre-check, is the real guard against double-booking).
      return NextResponse.json({ error: "slot no longer available" }, { status: 409 });
    }
    const booking = inserted[0];

    after(async () => {
      const joinUrl = await createVideoMeetingIfNeeded({
        bookingId: booking.id,
        provider: videoProviderToStore,
        topic: `Strategy Call — ${clientName}`,
        start,
        end: check.end,
        durationMinutes: sessionTypes.discovery_call.durationMinutes,
        attendeeEmail: clientEmail,
      });

      const result = await sendEmail({
        to: clientEmail,
        subject: "You're booked — free strategy call",
        html: bookingConfirmationEmailHtml({
          clientName,
          start,
          label: sessionTypes.discovery_call.label,
          joinUrl,
          meetingFormat: videoProviderToStore,
        }),
      });
      if (!result.success) {
        console.error(`[booking] confirmation email failed for booking ${booking.id}:`, result.error);
        await recordNotificationFailure({
          context: "discovery_call_confirmation",
          recipientEmail: clientEmail,
          errorMessage: result.error ?? "unknown error",
          bookingId: booking.id,
        });
      }
      await notifyOwnerOfBooking({
        event: "booked",
        clientName,
        clientEmail,
        label: sessionTypes.discovery_call.label,
        start,
        meetingFormat: videoProviderToStore,
      });
    });

    return NextResponse.json({ status: "confirmed", bookingId: booking.id });
  }

  // training_session — paid, so the booking starts 'pending_payment' and
  // only becomes 'confirmed' once the Stripe webhook fires.
  let inserted;
  try {
    inserted = await db
      .insert(bookings)
      .values({
        sessionType: type,
        scheduledStart: start,
        scheduledEnd: check.end,
        clientName,
        clientEmail,
        status: "pending_payment",
        videoProvider: videoProviderToStore,
      })
      .returning();
  } catch {
    return NextResponse.json({ error: "slot no longer available" }, { status: 409 });
  }
  const booking = inserted[0];

  // The demo skips the card step: the session is booked and "paid" at the
  // demo price straight away, and the visitor lands on the same
  // confirmation page a real payment returns to.
  if (IS_DEMO) {
    const pricing = await getPricingConfig();
    const demoCheckoutId = `cs_test_demo${randomBytes(12).toString("hex")}`;
    await db.insert(checkoutSessions).values({
      stripeCheckoutSessionId: demoCheckoutId,
      clientEmail,
      kind: "one_time_session",
      status: "completed",
      bookingId: booking.id,
      amountCents: pricing.amountCents,
      currency: "usd",
      completedAt: new Date(),
    });
    await db.update(bookings).set({ status: "confirmed" }).where(eq(bookings.id, booking.id));
    return NextResponse.json({ status: "pending_payment", checkoutUrl: `/booking-confirmed?session_id=${demoCheckoutId}` });
  }

  let stripe;
  try {
    stripe = getStripe();
  } catch {
    // Payments aren't configured — don't hold the slot hostage for a
    // checkout that can never complete.
    await db.delete(bookings).where(eq(bookings.id, booking.id));
    return NextResponse.json({ error: "payments are not configured" }, { status: 503 });
  }

  const pricing = await getPricingConfig();
  const session = await stripe.checkout.sessions.create(
    {
      mode: "payment",
      customer_email: clientEmail,
      line_items: [
        {
          price_data: {
            currency: "usd",
            unit_amount: pricing.amountCents,
            product_data: { name: `${pricing.label} (${pricing.durationMinutes} min)` },
          },
          quantity: 1,
        },
      ],
      success_url: `${SITE_URL}/booking-confirmed?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${SITE_URL}/#book`,
      // Stripe's minimum expiry window — keeps an abandoned checkout from
      // holding this slot for longer than necessary (cron cleanup below
      // still re-verifies against Stripe before freeing it either way).
      expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
    },
    { idempotencyKey: `booking:${booking.id}` },
  );

  await db.insert(checkoutSessions).values({
    stripeCheckoutSessionId: session.id,
    clientEmail,
    kind: "one_time_session",
    status: "pending",
    bookingId: booking.id,
  });

  return NextResponse.json({ status: "pending_payment", checkoutUrl: session.url });
}
