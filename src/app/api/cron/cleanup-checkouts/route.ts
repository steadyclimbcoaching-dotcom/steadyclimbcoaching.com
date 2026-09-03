import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { db } from "@/lib/db";
import { bookings, checkoutSessions } from "@/lib/db/schema";
import { and, eq, isNotNull, isNull, lt, ne, or } from "drizzle-orm";

const ABANDON_AFTER_MS = 1000 * 60 * 60 * 24; // 24 hours — manual/fallback checkouts (no linked booking)
// Booking-linked checkouts get a much shorter window: the Stripe Checkout
// session itself already expires at 30 min (set in api/booking/route.ts) so
// this only needs to run comfortably after that to free the held slot for
// someone else — holding it for a full day would be a real product bug.
const ABANDON_AFTER_MS_BOOKING = 1000 * 60 * 40; // 40 minutes

// Abandoned-checkout cleanup (Reliability Patterns, prompt.md) — a locally-
// stored 'pending' status can be stale if a webhook was delayed or lost, so
// this re-verifies against Stripe directly before ever marking anything
// expired. A real completed sale must never be silently discarded because
// of a missed webhook — a 'complete' status found here means the webhook
// simply hasn't arrived yet, so it heals the row instead of expiring it.
// When a checkout is tied to a booking (self-built calendar), an expired
// checkout also cascades to expire the booking — this is what actually
// frees the slot back up for another client.
export async function POST(req: NextRequest) {
  // Vercel Cron Jobs automatically send this header when CRON_SECRET is
  // configured — https://vercel.com/docs/cron-jobs/manage-cron-jobs#securing-cron-jobs
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const bookingCutoff = new Date(Date.now() - ABANDON_AFTER_MS_BOOKING);
  const fallbackCutoff = new Date(Date.now() - ABANDON_AFTER_MS);
  const stalePending = await db
    .select()
    .from(checkoutSessions)
    .where(
      and(
        eq(checkoutSessions.status, "pending"),
        or(
          and(isNotNull(checkoutSessions.bookingId), lt(checkoutSessions.createdAt, bookingCutoff)),
          and(isNull(checkoutSessions.bookingId), lt(checkoutSessions.createdAt, fallbackCutoff)),
        ),
      ),
    );

  const stripe = getStripe();
  let healed = 0;
  let expired = 0;

  for (const row of stalePending) {
    const realSession = await stripe.checkout.sessions.retrieve(
      row.stripeCheckoutSessionId,
    );

    if (realSession.payment_status === "paid" || realSession.status === "complete") {
      // A webhook was missed — heal the row instead of expiring a real sale.
      await db
        .update(checkoutSessions)
        .set({ status: "completed", completedAt: new Date() })
        .where(eq(checkoutSessions.id, row.id));
      healed++;
      console.error(
        `[cleanup-checkouts] Healed session ${row.stripeCheckoutSessionId} — webhook was missed`,
      );
    } else if (realSession.status === "expired") {
      await db
        .update(checkoutSessions)
        .set({ status: "expired" })
        .where(eq(checkoutSessions.id, row.id));

      if (row.bookingId) {
        // Status-guarded, same reliability pattern as everywhere else —
        // only expire it if still pending, never touch an already-confirmed
        // booking (a race where the webhook lands between our Stripe read
        // above and this update).
        await db
          .update(bookings)
          .set({ status: "expired" })
          .where(and(eq(bookings.id, row.bookingId), ne(bookings.status, "confirmed")));
      }

      expired++;
    }
    // Otherwise still genuinely open — leave it pending, revisit next run.
  }

  return NextResponse.json({ checked: stalePending.length, healed, expired });
}
