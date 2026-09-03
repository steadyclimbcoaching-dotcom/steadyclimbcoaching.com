import Stripe from "stripe";

let stripeClient: Stripe | null = null;

/** Lazily constructed so a missing key fails the specific request that needs
 * Stripe, not the whole app at boot. */
export function getStripe(): Stripe {
  if (!stripeClient) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
    stripeClient = new Stripe(key);
  }
  return stripeClient;
}
