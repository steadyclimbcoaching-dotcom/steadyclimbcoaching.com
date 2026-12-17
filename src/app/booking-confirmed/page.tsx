import { eq, sql } from "drizzle-orm";
import PurchaseConversion from "@/components/PurchaseConversion";
import QuestionnaireCta from "@/components/QuestionnaireCta";
import { db } from "@/lib/db";
import { checkoutSessions, questionnaireResponses } from "@/lib/db/schema";
import { questionnairePathFor } from "@/lib/bookingEmails";
import { getStripe } from "@/lib/stripe";
import { IS_DEMO } from "@/lib/brand";

// Stripe Checkout success_url target. The webhook (api/webhooks/stripe),
// not this page, is the source of truth that payment actually succeeded —
// this is just the client-side redirect landing, per Cross-Cutting
// Requirements' failure-handling guidance (a 200 from a route proves the
// route ran, not that the payment settled).
//
// On top of the message, this page adds two things: the pre-session
// questionnaire button, and the ad-platform Purchase conversion — the latter
// only after asking Stripe directly that this checkout really is paid, so a
// visitor can't trigger a fake purchase by typing the URL.
const isCheckoutId = (id: string | undefined): id is string => !!id && /^cs_(test|live)_[A-Za-z0-9]+$/.test(id);

// Questionnaire button: the checkout's own row says who this is and which
// booking it's for — no Stripe call needed, so it shows even if Stripe is
// slow. The (unguessable) checkout id in the URL is what scopes it.
async function questionnaireFor(sessionId: string | undefined) {
  if (!isCheckoutId(sessionId)) return null;
  try {
    const [checkout] = await db
      .select({ email: checkoutSessions.clientEmail, bookingId: checkoutSessions.bookingId })
      .from(checkoutSessions)
      .where(eq(checkoutSessions.stripeCheckoutSessionId, sessionId))
      .limit(1);
    if (!checkout?.bookingId) return null;
    const [existing] = await db
      .select({ id: questionnaireResponses.id })
      .from(questionnaireResponses)
      .where(sql`lower(${questionnaireResponses.clientEmail}) = lower(${checkout.email})`)
      .limit(1);
    return { href: questionnairePathFor(checkout.email, checkout.bookingId), done: !!existing };
  } catch (err) {
    console.error("[booking-confirmed] couldn't look up checkout for the questionnaire link", err);
    return null;
  }
}

async function paidCheckout(sessionId: string | undefined) {
  // Demo payments never reach Stripe, and the demo fires no ad conversions.
  if (IS_DEMO || !isCheckoutId(sessionId)) return null;
  try {
    const session = await getStripe().checkout.sessions.retrieve(sessionId);
    if (session.payment_status !== "paid" || session.amount_total === null) return null;
    return { id: session.id, value: session.amount_total / 100, currency: session.currency ?? "usd" };
  } catch (err) {
    // No conversion is better than a broken confirmation page.
    console.error("[booking-confirmed] couldn't verify checkout for conversion tracking", err);
    return null;
  }
}

export default async function BookingConfirmedPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string }>;
}) {
  const { session_id } = await searchParams;
  const [purchase, questionnaire] = await Promise.all([paidCheckout(session_id), questionnaireFor(session_id)]);

  return (
    <div className="mx-auto max-w-xl px-6 py-24 text-center">
      <h1 className="font-display text-3xl font-extrabold text-text-primary">
        You&rsquo;re confirmed
      </h1>
      <p className="mt-4 font-body text-text-secondary">
        {IS_DEMO
          ? "On a real site the client now gets a confirmation email, and the coach sees the booking in the admin."
          : "Check your email for the details. Looking forward to working with you."}
      </p>
      {questionnaire && <QuestionnaireCta href={questionnaire.href} done={questionnaire.done} />}
      {purchase && <PurchaseConversion {...purchase} />}
    </div>
  );
}
