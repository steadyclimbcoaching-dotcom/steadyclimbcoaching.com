import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { pageBlocks } from "@/lib/db/schema";
import { truncateTestTables } from "@/test/dbHelpers";
import { getAllBlocks, getBlockById } from "./pageBlocks";

beforeEach(async () => {
  await truncateTestTables();
});

describe("getAllBlocks", () => {
  it("returns blocks ordered by sortOrder", async () => {
    await db.insert(pageBlocks).values([
      { blockType: "pricing", content: { headline: "b" }, sortOrder: 1 },
      { blockType: "hero", content: { headline: "a" }, sortOrder: 0 },
    ]);
    const rows = await getAllBlocks();
    expect(rows.map((r) => r.blockType)).toEqual(["hero", "pricing"]);
  });

  it("returns an empty array when there are no blocks", async () => {
    expect(await getAllBlocks()).toEqual([]);
  });

  it("breaks ties in sortOrder by id, for a deterministic order", async () => {
    const inserted = await db
      .insert(pageBlocks)
      .values([
        { blockType: "pricing", content: { headline: "b" }, sortOrder: 0 },
        { blockType: "hero", content: { headline: "a" }, sortOrder: 0 },
      ])
      .returning();
    const [first, second] = [...inserted].sort((a, b) => a.id - b.id);
    const rows = await getAllBlocks();
    expect(rows.map((r) => r.id)).toEqual([first.id, second.id]);
  });
});

describe("getBlockById", () => {
  it("returns null for a nonexistent id", async () => {
    expect(await getBlockById(999999)).toBeNull();
  });

  it("returns the matching row", async () => {
    const [inserted] = await db
      .insert(pageBlocks)
      .values({ blockType: "hero", content: { headline: "x" }, sortOrder: 0 })
      .returning();
    const found = await getBlockById(inserted.id);
    expect(found?.blockType).toBe("hero");
    expect(found?.id).toBe(inserted.id);
  });
});
