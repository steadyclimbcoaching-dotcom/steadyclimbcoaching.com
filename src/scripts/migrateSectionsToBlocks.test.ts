import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { pageBlocks, siteSections } from "@/lib/db/schema";
import { truncateTestTables } from "@/test/dbHelpers";
import { migrateSectionsToBlocks } from "./migrateSectionsToBlocks";

beforeEach(async () => {
  await truncateTestTables();
});

describe("migrateSectionsToBlocks", () => {
  it("migrates matching site_sections rows into page_blocks, 1:1", async () => {
    await db.insert(siteSections).values([
      { key: "hero", content: { headline: "Test Hero" }, visible: true, sortOrder: 0 },
      { key: "pricing_config", content: { amountCents: 15000 }, visible: true, sortOrder: 99 },
    ]);

    const result = await migrateSectionsToBlocks();
    expect(result.migrated).toBe(1);

    const blocks = await db.select().from(pageBlocks);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].blockType).toBe("hero");
    expect(blocks[0].content).toEqual({ headline: "Test Hero" });
    expect(blocks[0].sortOrder).toBe(0);
    expect(blocks[0].visible).toBe(true);

    // pricing_config is not a page block — must never be migrated, and
    // must still be exactly where it was.
    const remainingSections = await db.select().from(siteSections);
    expect(remainingSections.some((r) => r.key === "pricing_config")).toBe(true);
  });

  it("preserves visible: false and non-default sortOrder", async () => {
    await db.insert(siteSections).values({
      key: "gallery", content: { headline: "hidden gallery" }, visible: false, sortOrder: 5,
    });
    await migrateSectionsToBlocks();
    const [block] = await db.select().from(pageBlocks);
    expect(block.visible).toBe(false);
    expect(block.sortOrder).toBe(5);
  });

  it("is a no-op if page_blocks already has rows (idempotent re-run)", async () => {
    await db.insert(siteSections).values({
      key: "hero", content: { headline: "x" }, visible: true, sortOrder: 0,
    });
    await db.insert(pageBlocks).values({
      blockType: "hero", content: { headline: "already migrated" }, sortOrder: 0,
    });

    const result = await migrateSectionsToBlocks();
    expect(result.migrated).toBe(0);

    const blocks = await db.select().from(pageBlocks);
    expect(blocks).toHaveLength(1); // unchanged, not duplicated
    expect((blocks[0].content as { headline: string }).headline).toBe("already migrated");
  });

  it("reports skipped when there are no matching site_sections rows", async () => {
    const result = await migrateSectionsToBlocks();
    expect(result.migrated).toBe(0);
    expect(result.skipped).toContain("no matching");
  });
});
