// Split out from lib/pricing.ts so client components (Booking.tsx) can
// import the type/default without pulling in getPricingConfig()'s DB
// access — lib/db (the postgres driver) can't be bundled for the browser.
export interface PricingConfig {
  amountCents: number;
  label: string;
  durationMinutes: number;
  discoveryCallDurationMinutes: number;
}

// Richard's confirmed single-session rate (rate list, 11/20/2026). Admin-
// editable (site_sections key 'pricing_config') — this constant is only the
// fallback used until an admin row exists.
export const DEFAULT_PRICING_CONFIG: PricingConfig = {
  amountCents: 15000, // $150
  label: "Single session",
  durationMinutes: 60,
  discoveryCallDurationMinutes: 15,
};
