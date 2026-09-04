import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { pageBlocks } from "@/lib/db/schema";
import { ADMIN_SESSION_COOKIE, createSessionToken } from "@/lib/adminAuth";
import { truncateTestTables } from "@/test/dbHelpers";

function requestWithRole(role: "client" | "agency", body: unknown) {
  const token = createSessionToken(role);
  return new NextRequest("http://localhost/api/admin/blocks", {
    method: "POST",
    headers: { "Content-Type": "application/json", cookie: `${ADMIN_SESSION_COOKIE}=${token}` },
    body: JSON.stringify(body),
  });
}

beforeEach(async () => {
  await truncateTestTables();
});

describe("POST /api/admin/blocks", () => {
  it("rejects a client-role session", async () => {
    const { POST } = await import("./route");
    const res = await POST(requestWithRole("client", { blockType: "hero" }));
    expect(res.status).toBe(401);
  });

  it("creates a new instance for an agency-role session", async () => {
    const { POST } = await import("./route");
    const res = await POST(requestWithRole("agency", { blockType: "testimonials" }));
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.block.blockType).toBe("testimonials");

    const rows = await db.select().from(pageBlocks);
    expect(rows).toHaveLength(1);
  });

  it("rejects an unknown block type", async () => {
    const { POST } = await import("./route");
    const res = await POST(requestWithRole("agency", { blockType: "not_a_real_type" }));
    expect(res.status).toBe(400);
  });

  it("appends after the current highest sortOrder", async () => {
    await db.insert(pageBlocks).values({ blockType: "hero", content: {}, sortOrder: 5 });
    const { POST } = await import("./route");
    const res = await POST(requestWithRole("agency", { blockType: "pricing" }));
    const body = await res.json();
    expect(body.block.sortOrder).toBe(6);
  });
});
