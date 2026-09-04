import { describe, expect, it } from "vitest";
import { BLOCK_REGISTRY, zodSchemaForBlock } from "./blockRegistry";

const EXPECTED_TYPES = [
  "hero", "pain_point", "gallery", "testimonials",
  "roi_calculator", "bio", "booking", "pricing",
];

describe("BLOCK_REGISTRY", () => {
  it("has exactly the 8 migrated block types", () => {
    expect(Object.keys(BLOCK_REGISTRY).sort()).toEqual([...EXPECTED_TYPES].sort());
  });

  it("every block type's real default content passes its own schema", () => {
    for (const blockType of EXPECTED_TYPES) {
      const schema = zodSchemaForBlock(blockType);
      expect(schema, `no schema for ${blockType}`).not.toBeNull();
      const result = schema!.safeParse(BLOCK_REGISTRY[blockType].defaultContent);
      expect(
        result.success,
        `${blockType}: ${JSON.stringify(result.success ? null : result.error.issues)}`,
      ).toBe(true);
    }
  });

  it("rejects the wrong count for an exact-length field (hero planSteps)", () => {
    const schema = zodSchemaForBlock("hero")!;
    const tooMany = {
      ...(BLOCK_REGISTRY.hero.defaultContent as object),
      planSteps: ["a", "b", "c", "d"],
    };
    expect(schema.safeParse(tooMany).success).toBe(false);
  });

  it("returns null for an unknown block type", () => {
    expect(zodSchemaForBlock("not_a_real_block")).toBeNull();
  });
});
