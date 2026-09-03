import { describe, expect, it } from "vitest";
import { DEFAULT_CONTENT_BY_KEY, zodSchemaForSection } from "./adminSectionSchemas";

describe("zodSchemaForSection", () => {
  it("accepts each section's real default content", () => {
    for (const key of Object.keys(DEFAULT_CONTENT_BY_KEY)) {
      const schema = zodSchemaForSection(key);
      expect(schema, `no schema for ${key}`).not.toBeNull();
      const result = schema!.safeParse(DEFAULT_CONTENT_BY_KEY[key]);
      expect(result.success, `${key}: ${JSON.stringify(result.success ? null : result.error.issues)}`).toBe(
        true,
      );
    }
  });

  it("rejects Hero content with the wrong number of plan steps", () => {
    const schema = zodSchemaForSection("hero")!;
    const tooMany = {
      ...DEFAULT_CONTENT_BY_KEY.hero as object,
      planSteps: ["one", "two", "three", "four"],
    };
    expect(schema.safeParse(tooMany).success).toBe(false);

    const tooFew = {
      ...DEFAULT_CONTENT_BY_KEY.hero as object,
      planSteps: ["one", "two"],
    };
    expect(schema.safeParse(tooFew).success).toBe(false);
  });

  it("rejects Bio content with the wrong number of philosophy paragraphs", () => {
    const schema = zodSchemaForSection("bio")!;
    const tooMany = {
      ...DEFAULT_CONTENT_BY_KEY.bio as object,
      philosophyParagraphs: ["one", "two", "three"],
    };
    expect(schema.safeParse(tooMany).success).toBe(false);
  });

  it("rejects the wrong field type", () => {
    const schema = zodSchemaForSection("pricing_config")!;
    const wrongType = { ...DEFAULT_CONTENT_BY_KEY.pricing_config as object, amountCents: "15000" };
    expect(schema.safeParse(wrongType).success).toBe(false);
  });

  it("returns null for an unknown section key", () => {
    expect(zodSchemaForSection("not_a_real_section")).toBeNull();
  });
});
