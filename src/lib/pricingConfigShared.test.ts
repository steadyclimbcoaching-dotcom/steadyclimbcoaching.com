import { describe, expect, it } from "vitest";
import { DEFAULT_PRICING_CONFIG } from "./pricingConfigShared";

describe("DEFAULT_PRICING_CONFIG", () => {
  it("has the shape PricingConfig requires, with sane positive values", () => {
    expect(typeof DEFAULT_PRICING_CONFIG.label).toBe("string");
    expect(DEFAULT_PRICING_CONFIG.label.length).toBeGreaterThan(0);
    expect(DEFAULT_PRICING_CONFIG.amountCents).toBeGreaterThan(0);
    expect(Number.isInteger(DEFAULT_PRICING_CONFIG.amountCents)).toBe(true);
    expect(DEFAULT_PRICING_CONFIG.durationMinutes).toBeGreaterThan(0);
    expect(DEFAULT_PRICING_CONFIG.discoveryCallDurationMinutes).toBeGreaterThan(0);
  });

  it("keeps the discovery call shorter than a full training session", () => {
    // A real invariant this business relies on, not an arbitrary assertion —
    // the free call is meant to be a short strategy call, not a full session.
    expect(DEFAULT_PRICING_CONFIG.discoveryCallDurationMinutes).toBeLessThan(
      DEFAULT_PRICING_CONFIG.durationMinutes,
    );
  });
});
