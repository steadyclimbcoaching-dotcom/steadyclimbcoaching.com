import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { bookings } from "@/lib/db/schema";
import { truncateTestTables } from "@/test/dbHelpers";
import { ADMIN_SESSION_COOKIE, createSessionToken } from "@/lib/adminAuth";
import { addTag, allTags, normalizeTag, removeTag, tagsFor } from "./clientTags";
import { clientsCsv, listClients } from "./clientList";

beforeEach(async () => {
  await truncateTestTables();
  for (const [name, email] of [
    ["Ana Lopez", "ana@example.com"],
    ["Ben Ortiz", "ben@example.com"],
  ]) {
    await db.insert(bookings).values({
      sessionType: "training_session",
      scheduledStart: new Date(Date.now() - 86_400_000),
      scheduledEnd: new Date(Date.now() - 82_800_000),
      clientName: name,
      clientEmail: email,
      status: "confirmed",
    });
  }
});

describe("normalizeTag", () => {
  it("tidies spacing, spells VIP one way, refuses junk", () => {
    expect(normalizeTag("  Early   birds ")).toBe("Early birds");
    expect(normalizeTag("vip")).toBe("VIP");
    expect(normalizeTag("")).toBeNull();
    expect(normalizeTag("=cmd()")).toBeNull();
    expect(normalizeTag("<b>x</b>")).toBeNull();
    expect(normalizeTag("x".repeat(25))).toBeNull();
    expect(normalizeTag("Café")).toBe("Café");
  });
});

describe("tags", () => {
  it("adds, keeps one spelling across clients, puts VIP first, removes", async () => {
    await addTag("Ana@Example.com", "Mornings");
    await addTag("ana@example.com", "vip");
    expect(await tagsFor("ana@example.com")).toEqual(["VIP", "Mornings"]);
    // Ben gets the existing spelling.
    expect(await addTag("ben@example.com", "MORNINGS")).toEqual(["Mornings"]);
    // Adding twice is harmless.
    expect(await addTag("ben@example.com", "mornings")).toEqual(["Mornings"]);
    expect(await allTags()).toEqual([
      { tag: "VIP", clients: 1 },
      { tag: "Mornings", clients: 2 },
    ]);
    expect(await removeTag("ana@example.com", "VIP")).toEqual(["Mornings"]);
  });

  it("caps tags per client", async () => {
    for (let i = 0; i < 10; i++) await addTag("ana@example.com", `T${i}`);
    await expect(addTag("ana@example.com", "One more")).rejects.toThrow(/up to 10/);
  });

  it("filters the Clients list by tag and exports the tags", async () => {
    await addTag("ben@example.com", "VIP");
    await addTag("ben@example.com", "Online");
    const { rows } = await listClients({ tag: "VIP" });
    expect(rows.map((r) => [r.name, r.tags])).toEqual([["Ben Ortiz", ["VIP", "Online"]]]);
    expect(clientsCsv(rows)).toContain(",VIP; Online\r\n");
    const { GET } = await import("@/app/api/admin/clients/export/route");
    const res = await GET(
      new NextRequest("http://localhost/api/admin/clients/export?tag=VIP", {
        headers: { cookie: `${ADMIN_SESSION_COOKIE}=${createSessionToken("client")}` },
      }),
    );
    expect(res.headers.get("content-disposition")).toContain("steady-climb-clients-vip-");
    expect((await listClients({})).rows.find((r) => r.name === "Ana Lopez")?.tags).toEqual([]);
  });
});

describe("tags API", () => {
  const req = (method: "POST" | "DELETE", body: unknown, role?: "client" | "agency") =>
    new NextRequest("http://localhost/api/admin/client-tags", {
      method,
      body: JSON.stringify(body),
      headers: {
        "content-type": "application/json",
        ...(role ? { cookie: `${ADMIN_SESSION_COOKIE}=${createSessionToken(role)}` } : {}),
      },
    });

  it("needs an admin session", async () => {
    const { POST } = await import("@/app/api/admin/client-tags/route");
    expect((await POST(req("POST", { email: "ana@example.com", tag: "VIP" }))).status).toBe(401);
    expect(await tagsFor("ana@example.com")).toEqual([]);
  });

  it("adds and removes, with a readable error for a bad tag", async () => {
    const { POST, DELETE } = await import("@/app/api/admin/client-tags/route");
    const added = await POST(req("POST", { email: "ana@example.com", tag: "VIP" }, "client"));
    expect(await added.json()).toEqual({ tags: ["VIP"] });
    const bad = await POST(req("POST", { email: "ana@example.com", tag: "=SUM(A1)" }, "client"));
    expect(bad.status).toBe(400);
    expect((await bad.json()).error).toMatch(/letters, numbers/);
    const removed = await DELETE(req("DELETE", { email: "ana@example.com", tag: "VIP" }, "client"));
    expect(await removed.json()).toEqual({ tags: [] });
  });
});
