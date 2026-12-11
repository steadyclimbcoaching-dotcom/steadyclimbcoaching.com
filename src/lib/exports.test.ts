import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { bookings, checkoutSessions } from "@/lib/db/schema";
import { truncateTestTables } from "@/test/dbHelpers";
import { ADMIN_SESSION_COOKIE, createSessionToken } from "@/lib/adminAuth";
import { toCsv } from "./csv";

const days = (d: number) => new Date(Date.now() + d * 86_400_000);

const req = (path: string, role?: "client" | "agency") =>
  new NextRequest(`http://localhost${path}`, {
    headers: role ? { cookie: `${ADMIN_SESSION_COOKIE}=${createSessionToken(role)}` } : {},
  });

const lines = async (res: Response) => (await res.text()).replace(/^﻿/, "").trim().split("\r\n");

beforeEach(async () => {
  await truncateTestTables();
  const [paid] = await db
    .insert(bookings)
    .values({
      sessionType: "training_session",
      scheduledStart: days(-5),
      scheduledEnd: new Date(days(-5).getTime() + 3_600_000),
      clientName: "=HYPERLINK(\"x\")",
      clientEmail: "ana@example.com",
      status: "confirmed",
    })
    .returning();
  await db.insert(checkoutSessions).values({
    stripeCheckoutSessionId: "cs_ana",
    clientEmail: "ana@example.com",
    kind: "one_time_session",
    status: "completed",
    bookingId: paid.id,
    amountCents: 15000,
    currency: "usd",
    completedAt: days(-6),
  });
  await db.insert(bookings).values({
    sessionType: "discovery_call",
    scheduledStart: days(3),
    scheduledEnd: new Date(days(3).getTime() + 900_000),
    clientName: "Ben, Ortiz",
    clientEmail: "ben@example.com",
    status: "confirmed",
  });
});

describe("toCsv", () => {
  it("quotes commas and quotes, defuses formulas, adds a BOM", () => {
    const out = toCsv(["A", "B"], [["=1+1", 'say "hi", ok']]);
    expect(out).toBe('﻿A,B\r\n\'=1+1,"say ""hi"", ok"\r\n');
  });
});

describe("bookings export", () => {
  it("needs an admin session", async () => {
    const { GET } = await import("@/app/api/admin/bookings/export/route");
    expect((await GET(req("/api/admin/bookings/export"))).status).toBe(401);
  });

  it("follows the page's filters, as a never-cached download", async () => {
    const { GET } = await import("@/app/api/admin/bookings/export/route");
    const res = await GET(req("/api/admin/bookings/export?when=any", "client"));
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("content-disposition")).toMatch(/^attachment; filename="steady-climb-bookings-any-\d{4}-\d{2}-\d{2}\.csv"$/);
    const rows = await lines(res);
    expect(rows[0]).toMatch(/^Booking #,Date,Start,End,Session,Client,Email,Status,Payment,Amount/);
    expect(rows).toHaveLength(3);
    // Newest first for "all dates"; the call is free; the paid one shows its amount.
    expect(rows[1]).toContain('"Ben, Ortiz",ben@example.com,Confirmed,Free');
    expect(rows[2]).toContain("'=HYPERLINK");
    expect(rows[2]).toContain("Paid by card,150.00");

    const upcoming = await lines(await GET(req("/api/admin/bookings/export", "client")));
    expect(upcoming).toHaveLength(2);
  });
});

describe("clients export", () => {
  it("needs an admin session", async () => {
    const { GET } = await import("@/app/api/admin/clients/export/route");
    expect((await GET(req("/api/admin/clients/export"))).status).toBe(401);
  });

  it("follows the search, filter and sort", async () => {
    const { GET } = await import("@/app/api/admin/clients/export/route");
    const all = await lines(await GET(req("/api/admin/clients/export?sort=revenue", "agency")));
    expect(all[0]).toBe("Name,Email,First booked,Strategy calls,Sessions,Revenue,Last session,Next session,Waiver signed,Tags");
    expect(all).toHaveLength(3);
    expect(all[1]).toMatch(/^"'=HYPERLINK.*,ana@example\.com,.*,0,1,150\.00,/);

    const paying = await GET(req("/api/admin/clients/export?segment=paying", "client"));
    expect(paying.headers.get("content-disposition")).toContain("steady-climb-clients-paying-");
    expect(await lines(paying)).toHaveLength(2);
  });
});
