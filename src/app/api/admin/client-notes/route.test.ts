import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { clientNotes } from "@/lib/db/schema";
import { truncateTestTables } from "@/test/dbHelpers";
import { ADMIN_SESSION_COOKIE, createSessionToken } from "@/lib/adminAuth";

function req(url: string, init: { method: string; body?: unknown; role?: "client" | "agency" }) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (init.role) headers.cookie = `${ADMIN_SESSION_COOKIE}=${createSessionToken(init.role)}`;
  return new NextRequest(url, { method: init.method, headers, body: init.body ? JSON.stringify(init.body) : undefined });
}

beforeEach(async () => {
  await truncateTestTables();
});

describe("client notes API", () => {
  it("lets Richard (client role) add and delete a note; email is stored lower-cased", async () => {
    const { POST } = await import("./route");
    const res = await POST(req("http://localhost/api/admin/client-notes", { method: "POST", role: "client", body: { email: "Ana@Example.com", body: "Tight hips" } }));
    expect(res.status).toBe(201);
    const [note] = await db.select().from(clientNotes);
    expect(note).toMatchObject({ clientEmail: "ana@example.com", body: "Tight hips", authorRole: "client" });

    const { DELETE } = await import("./[id]/route");
    const del = await DELETE(req(`http://localhost/api/admin/client-notes/${note.id}`, { method: "DELETE", role: "client" }), {
      params: Promise.resolve({ id: String(note.id) }),
    });
    expect(del.status).toBe(200);
    expect(await db.select().from(clientNotes)).toHaveLength(0);
  });

  it("rejects requests without an admin session", async () => {
    const { POST } = await import("./route");
    const res = await POST(req("http://localhost/api/admin/client-notes", { method: "POST", body: { email: "a@example.com", body: "x" } }));
    expect(res.status).toBe(401);
  });
});
