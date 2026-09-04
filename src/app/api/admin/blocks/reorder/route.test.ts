import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { asc } from "drizzle-orm";
import { db } from "@/lib/db";
import { pageBlocks } from "@/lib/db/schema";
import { ADMIN_SESSION_COOKIE, createSessionToken } from "@/lib/adminAuth";
import { truncateTestTables } from "@/test/dbHelpers";

beforeEach(async () => {
  await truncateTestTables();
});

describe("PATCH /api/admin/blocks/reorder", () => {
  it("rejects a client-role session — content editing is agency-only", async () => {
    const inserted = await db
      .insert(pageBlocks)
      .values([
        { blockType: "hero", content: {}, sortOrder: 0 },
        { blockType: "pricing", content: {}, sortOrder: 1 },
      ])
      .returning();

    const token = createSessionToken("client");
    const { PATCH } = await import("./route");
    const res = await PATCH(
      new NextRequest("http://localhost/api/admin/blocks/reorder", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", cookie: `${ADMIN_SESSION_COOKIE}=${token}` },
        body: JSON.stringify({ ids: [inserted[1].id, inserted[0].id] }),
      }),
    );
    expect(res.status).toBe(401);

    const rows = await db.select().from(pageBlocks).orderBy(asc(pageBlocks.sortOrder));
    expect(rows.map((r) => r.blockType)).toEqual(["hero", "pricing"]);
  });

  it("lets an agency-role session reorder blocks", async () => {
    const inserted = await db
      .insert(pageBlocks)
      .values([
        { blockType: "hero", content: {}, sortOrder: 0 },
        { blockType: "pricing", content: {}, sortOrder: 1 },
      ])
      .returning();

    const token = createSessionToken("agency");
    const { PATCH } = await import("./route");
    const res = await PATCH(
      new NextRequest("http://localhost/api/admin/blocks/reorder", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", cookie: `${ADMIN_SESSION_COOKIE}=${token}` },
        body: JSON.stringify({ ids: [inserted[1].id, inserted[0].id] }),
      }),
    );
    expect(res.status).toBe(200);

    const rows = await db.select().from(pageBlocks).orderBy(asc(pageBlocks.sortOrder));
    expect(rows.map((r) => r.blockType)).toEqual(["pricing", "hero"]);
  });

  it("rejects an unauthenticated request", async () => {
    const { PATCH } = await import("./route");
    const res = await PATCH(
      new NextRequest("http://localhost/api/admin/blocks/reorder", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [1, 2] }),
      }),
    );
    expect(res.status).toBe(401);
  });
});
