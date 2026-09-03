import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getStripe } from "@/lib/stripe";
import { db } from "@/lib/db";
import { checkoutSessions } from "@/lib/db/schema";
import { getPricingConfig } from "@/lib/pricing";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

const bodySchema = z.object({
  kind: z.literal("one_time_session"),
  email: z.email(),
});

// Stripe Checkout, one-time payment only (Phase 2, prompt.md). Monthly
// Membership (subscription + free trial) has been removed as an offering —
// this route only ever creates a one-time payment session now.
//
// This stays as a manual/fallback path (e.g. the trainer sends a payment
// link to someone who booked by phone) — the UI no longer calls it
// directly, since a single session is tied to a specific time slot and
// availability must be confirmed via the booking calendar BEFORE payment,
// not after. See api/booking/route.ts for the actual flow. Payments are
// optional at runtime — this 503s rather than failing at module load if
// STRIPE_SECRET_KEY isn't configured, matching lib/stripe.ts's lazy init.
export async function POST(req: NextRequest) {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid payload" }, { status: 400 });
  }
  const { kind, email } = parsed.data;

  let stripe;
  try {
    stripe = getStripe();
  } catch {
    return NextResponse.json(
      { error: "payments are not configured" },
      { status: 503 },
    );
  }

  const pricing = await getPricingConfig();
  const session = await stripe.checkout.sessions.create(
    {
      mode: "payment",
      customer_email: email,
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
    },
    // Idempotency: a retried click on the same email/kind within a short
    // window reuses the same session instead of creating a duplicate
    // (Reliability Patterns — same pattern used by a sibling project's
    // lead-marketplace checkout).
    {
      idempotencyKey: `checkout:${kind}:${email}:${Math.floor(Date.now() / 60_000)}`,
    },
  );

  await db.insert(checkoutSessions).values({
    stripeCheckoutSessionId: session.id,
    clientEmail: email,
    kind,
    status: "pending",
  });

  return NextResponse.json({ checkoutUrl: session.url });
}
