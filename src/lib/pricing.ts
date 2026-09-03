import { getSectionContent } from "@/lib/sectionContent";
import { DEFAULT_PRICING_CONFIG, type PricingConfig } from "@/lib/pricingConfigShared";

export type { PricingConfig };
export { DEFAULT_PRICING_CONFIG };

/** Single source of truth for session pricing/duration — SESSION_TYPES in
 * lib/bookingConfig.ts is derived from this, not a separate copy, so the
 * two can never drift out of sync. Server-only (reads the DB) — client
 * components needing the type/default should import
 * lib/pricingConfigShared.ts directly instead, so they don't pull in
 * lib/db's Node-only postgres driver. */
export async function getPricingConfig(): Promise<PricingConfig> {
  const { content } = await getSectionContent(
    "pricing_config",
    DEFAULT_PRICING_CONFIG,
  );
  return content;
}
