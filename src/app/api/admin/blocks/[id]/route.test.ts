import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { pageBlocks } from "@/lib/db/schema";
import { ADMIN_SESSION_COOKIE, createSessionToken } from "@/lib/adminAuth";
import { truncateTestTables } from "@/test/dbHelpers";

function requestWithRole(role: "client" | "agency", method: string, body?: unknown) {
  const token = createSessionToken(role);
  return new NextRequest("http://localhost/api/admin/blocks/1", {
    method,
    headers: { "Content-Type": "application/json", cookie: `${ADMIN_SESSION_COOKIE}=${token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

beforeEach(async () => {
  await truncateTestTables();
});

describe("PUT /api/admin/blocks/[id]", () => {
  it("rejects a client-role session outright — content editing is agency-only", async () => {
    const [row] = await db
      .insert(pageBlocks)
      .values({ blockType: "hero", content: { headline: "old" }, sortOrder: 0 })
      .returning();
    const { PUT } = await import("./route");
    const res = await PUT(
      requestWithRole("client", "PUT", {
        content: { headline: "new", ctaLabel: "Go", planSteps: ["a", "b", "c"] },
      }),
      { params: Promise.resolve({ id: String(row.id) }) },
    );
    expect(res.status).toBe(401);
    const [unchanged] = await db.select().from(pageBlocks).where(eq(pageBlocks.id, row.id));
    expect((unchanged.content as { headline: string }).headline).toBe("old");
  });

  it("lets an agency-role session edit content", async () => {
    const [row] = await db
      .insert(pageBlocks)
      .values({ blockType: "hero", content: { headline: "old" }, sortOrder: 0 })
      .returning();
    const { PUT } = await import("./route");
    const res = await PUT(
      requestWithRole("agency", "PUT", {
        content: { headline: "new", ctaLabel: "Go", planSteps: ["a", "b", "c"] },
      }),
      { params: Promise.resolve({ id: String(row.id) }) },
    );
    expect(res.status).toBe(200);
    const [updated] = await db.select().from(pageBlocks).where(eq(pageBlocks.id, row.id));
    expect((updated.content as { headline: string }).headline).toBe("new");
  });

  it("lets an agency-role session change the variant", async () => {
    const [row] = await db
      .insert(pageBlocks)
      .values({ blockType: "hero", content: {}, sortOrder: 0 })
      .returning();
    const { PUT } = await import("./route");
    const res = await PUT(requestWithRole("agency", "PUT", { variant: "compact" }), {
      params: Promise.resolve({ id: String(row.id) }),
    });
    expect(res.status).toBe(200);
    const [updated] = await db.select().from(pageBlocks).where(eq(pageBlocks.id, row.id));
    expect(updated.variant).toBe("compact");
  });

  it("rejects content that fails the block's own schema", async () => {
    const [row] = await db
      .insert(pageBlocks)
      .values({ blockType: "hero", content: {}, sortOrder: 0 })
      .returning();
    const { PUT } = await import("./route");
    const res = await PUT(
      requestWithRole("agency", "PUT", {
        content: { headline: "x", ctaLabel: "y", planSteps: ["only one"] },
      }),
      { params: Promise.resolve({ id: String(row.id) }) },
    );
    expect(res.status).toBe(400);
  });

  it("returns 404 for a nonexistent id", async () => {
    const { PUT } = await import("./route");
    const res = await PUT(requestWithRole("agency", "PUT", { visible: false }), {
      params: Promise.resolve({ id: "999999" }),
    });
    expect(res.status).toBe(404);
  });
});

describe("DELETE /api/admin/blocks/[id]", () => {
  it("rejects a client-role session", async () => {
    const [row] = await db
      .insert(pageBlocks)
      .values({ blockType: "hero", content: {}, sortOrder: 0 })
      .returning();
    const { DELETE } = await import("./route");
    const res = await DELETE(requestWithRole("client", "DELETE"), {
      params: Promise.resolve({ id: String(row.id) }),
    });
    expect(res.status).toBe(401);
  });

  it("removes the instance for an agency-role session", async () => {
    const [row] = await db
      .insert(pageBlocks)
      .values({ blockType: "hero", content: {}, sortOrder: 0 })
      .returning();
    const { DELETE } = await import("./route");
    const res = await DELETE(requestWithRole("agency", "DELETE"), {
      params: Promise.resolve({ id: String(row.id) }),
    });
    expect(res.status).toBe(200);
    const remaining = await db.select().from(pageBlocks);
    expect(remaining).toHaveLength(0);
  });
});
