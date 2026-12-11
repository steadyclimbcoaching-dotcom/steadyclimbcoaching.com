import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { bookings, questionnaireResponses } from "@/lib/db/schema";
import { truncateTestTables } from "@/test/dbHelpers";
import { ADMIN_SESSION_COOKIE, createSessionToken } from "@/lib/adminAuth";
import { searchClients } from "./clientSearch";

const day = 86_400_000;
const at = (offsetDays: number) => new Date(Date.now() + offsetDays * day);

async function book(name: string, email: string, startOffsetDays: number, createdOffsetDays: number, status = "confirmed") {
  await db.insert(bookings).values({
    sessionType: "training_session",
    scheduledStart: at(startOffsetDays),
    scheduledEnd: new Date(at(startOffsetDays).getTime() + 3_600_000),
    clientName: name,
    clientEmail: email,
    status,
    createdAt: at(createdOffsetDays),
  });
}

beforeEach(async () => {
  await truncateTestTables();
  await db.delete(questionnaireResponses);
  // Ana booked under her old name, then her new one; one session coming up.
  await book("Ana Lopez", "Ana@Example.com", -20, -30);
  await book("Ana Lopez-Hart", "ana@example.com", 3, -1);
  await book("Lana Brooks", "lana@example.com", -5, -10);
  await book("Ben Ortiz", "ben_o@example.com", -2, -3, "cancelled");
  // Only filled in the questionnaire.
  await db.insert(questionnaireResponses).values({
    clientEmail: "cara@example.com",
    clientName: "Cara Diaz",
    goals: "Run a 10k",
    activityLevel: "Light",
    consentBasis: "questionnaire_form_submission",
  });
});

describe("searchClients", () => {
  it("finds a client once, by email, under their latest name, with their next session", async () => {
    // "lana@" contains it too, but Ana's email starts with it.
    const hits = await searchClients("ana@");
    expect(hits.map((h) => h.email)).toEqual(["ana@example.com", "lana@example.com"]);
    expect(hits[0]).toMatchObject({ email: "ana@example.com", name: "Ana Lopez-Hart", bookings: 2 });
    expect(hits[0].nextSession).toBeInstanceOf(Date);
  });

  it("still finds someone by a name they used before", async () => {
    const hits = await searchClients("lopez");
    expect(hits.map((h) => h.email)).toEqual(["ana@example.com"]);
  });

  it("puts names that start with the search ahead of ones that merely contain it", async () => {
    const hits = await searchClients("ana");
    // "Ana…" starts with it; "Lana" only contains it.
    expect(hits.map((h) => h.name)).toEqual(["Ana Lopez-Hart", "Lana Brooks"]);
  });

  it("includes people who only filled in the questionnaire, and counts only confirmed bookings", async () => {
    expect(await searchClients("cara")).toMatchObject([{ name: "Cara Diaz", bookings: 0, nextSession: null }]);
    expect(await searchClients("ben")).toMatchObject([{ name: "Ben Ortiz", bookings: 0 }]);
  });

  it("treats % and _ literally, and ignores an empty search", async () => {
    expect(await searchClients("%")).toEqual([]);
    expect((await searchClients("_o@")).map((h) => h.name)).toEqual(["Ben Ortiz"]);
    expect(await searchClients("   ")).toEqual([]);
  });
});

describe("search API", () => {
  function req(role?: "client" | "agency", q = "ana") {
    const headers: Record<string, string> = {};
    if (role) headers.cookie = `${ADMIN_SESSION_COOKIE}=${createSessionToken(role)}`;
    return new NextRequest(`http://localhost/api/admin/search?q=${encodeURIComponent(q)}`, { headers });
  }

  it("refuses without an admin session", async () => {
    const { GET } = await import("@/app/api/admin/search/route");
    expect((await GET(req())).status).toBe(401);
  });

  it("returns matches with the next session already formatted, never cached", async () => {
    const { GET } = await import("@/app/api/admin/search/route");
    const res = await GET(req("client", "lopez"));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = await res.json();
    expect(body.clients).toHaveLength(1);
    expect(body.clients[0]).toMatchObject({ email: "ana@example.com", name: "Ana Lopez-Hart" });
    expect(body.clients[0].nextSession).toMatch(/^[A-Z][a-z]{2}, [A-Z][a-z]{2} \d{1,2}, \d{1,2}:\d{2}\s[AP]M$/);
  });
});
