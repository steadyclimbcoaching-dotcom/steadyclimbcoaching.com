import { getPricingConfig } from "@/lib/pricing";

// The trainer's home timezone — availability rules are wall-clock time in
// this zone, converted to UTC instants at read time (lib/timezone.ts).
// PLACEHOLDER default — Content Dependencies (prompt.md) requires this be
// set to Richard's real timezone before going live.
export const BOOKING_TIMEZONE = process.env.TRAINER_TIMEZONE ?? "America/New_York";

// How far out clients can book.
export const AVAILABILITY_WINDOW_DAYS = 14;

// Minimum lead time before a session can be booked — stops someone booking
// a slot 2 minutes from now that the trainer has no chance to see.
export const MIN_NOTICE_MINUTES = 120;

export type SessionTypeKey = "discovery_call" | "training_session";

export function isSessionTypeKey(value: string): value is SessionTypeKey {
  return value === "discovery_call" || value === "training_session";
}

export interface SessionTypeInfo {
  label: string;
  durationMinutes: number;
  priceCents: number;
}

/** Derived from lib/pricing.ts's getPricingConfig(), not a separate copy —
 * training_session's label/duration/price come straight from the same
 * admin-editable pricing_config row, so this can never drift out of sync
 * with what Pricing.tsx/Stripe actually charge. */
export async function getSessionTypes(): Promise<
  Record<SessionTypeKey, SessionTypeInfo>
> {
  const pricing = await getPricingConfig();
  return {
    discovery_call: {
      label: "Free Strategy Call",
      durationMinutes: pricing.discoveryCallDurationMinutes,
      priceCents: 0,
    },
    training_session: {
      label: pricing.label,
      durationMinutes: pricing.durationMinutes,
      priceCents: pricing.amountCents,
    },
  };
}
