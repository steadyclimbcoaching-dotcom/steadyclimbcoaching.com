import { describe, expect, it } from "vitest";
import { DEFAULT_PRICING_CONFIG_CONTENT, zodSchemaForPricingConfig } from "./adminSectionSchemas";

describe("zodSchemaForPricingConfig", () => {
  it("accepts the real default pricing config", () => {
    const result = zodSchemaForPricingConfig().safeParse(DEFAULT_PRICING_CONFIG_CONTENT);
    expect(result.success).toBe(true);
  });

  it("rejects the wrong field type", () => {
    const wrongType = { ...DEFAULT_PRICING_CONFIG_CONTENT, amountCents: "15000" };
    expect(zodSchemaForPricingConfig().safeParse(wrongType).success).toBe(false);
  });
});
