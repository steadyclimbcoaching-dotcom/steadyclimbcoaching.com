// Stripe Checkout success_url target. The webhook (api/webhooks/stripe),
// not this page, is the source of truth that payment actually succeeded —
// this is just the client-side redirect landing, per Cross-Cutting
// Requirements' failure-handling guidance (a 200 from a route proves the
// route ran, not that the payment settled).
export default function BookingConfirmedPage() {
  return (
    <div className="mx-auto max-w-xl px-6 py-24 text-center">
      <h1 className="font-display text-3xl font-extrabold text-text-primary">
        You&rsquo;re confirmed.
      </h1>
      <p className="mt-4 font-body text-text-secondary">
        Check your email for the details. Looking forward to working with
        you.
      </p>
    </div>
  );
}
