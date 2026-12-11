import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { bookings, checkoutSessions } from "@/lib/db/schema";
import { truncateTestTables } from "@/test/dbHelpers";
import { ADMIN_SESSION_COOKIE, createSessionToken } from "@/lib/adminAuth";
import { csvCell, listPayments, monthlyIncome, parsePaymentFilters, paymentsCsv, periodBounds } from "./payments";

// Mid-December in Richard's zone.
const now = new Date("2026-12-11T17:00:00Z");

async function pay(opts: {
  name: string;
  email: string;
  paidAt: string;
  cents: number;
  kind?: string;
  refundedCents?: number;
  refundedAt?: string;
}) {
  const [b] = await db
    .insert(bookings)
    .values({
      sessionType: "training_session",
      scheduledStart: new Date(new Date(opts.paidAt).getTime() + 3 * 86_400_000),
      scheduledEnd: new Date(new Date(opts.paidAt).getTime() + 3 * 86_400_000 + 3_600_000),
      clientName: opts.name,
      clientEmail: opts.email,
      status: opts.refundedAt ? "cancelled" : "confirmed",
    })
    .returning();
  await db.insert(checkoutSessions).values({
    stripeCheckoutSessionId: `cs_${b.id}_${opts.kind ?? "card"}`,
    clientEmail: opts.email,
    kind: opts.kind ?? "one_time_session",
    status: "completed",
    bookingId: b.id,
    amountCents: opts.cents,
    currency: "usd",
    completedAt: new Date(opts.paidAt),
    refundedCents: opts.refundedCents ?? null,
    refundedAt: opts.refundedAt ? new Date(opts.refundedAt) : null,
  });
}

beforeEach(async () => {
  await truncateTestTables();
  await pay({ name: "Ana Lopez", email: "ana@example.com", paidAt: "2026-12-02T15:00:00Z", cents: 15000 });
  await pay({ name: "Ben Ortiz", email: "ben@example.com", paidAt: "2026-12-05T15:00:00Z", cents: 12000, kind: "offsite" });
  await pay({
    name: "Cara Diaz",
    email: "cara@example.com",
    paidAt: "2026-11-20T15:00:00Z",
    cents: 15000,
    refundedCents: 15000,
    refundedAt: "2026-12-03T15:00:00Z",
  });
  // Nov 30, 11 PM Eastern is still November there, though December in UTC.
  await pay({ name: "Dan Fox", email: "dan@example.com", paidAt: "2026-12-01T04:00:00Z", cents: 10000 });
  // Not finished: never counted.
  await db.insert(checkoutSessions).values({
    stripeCheckoutSessionId: "cs_pending",
    clientEmail: "eve@example.com",
    kind: "one_time_session",
    status: "pending",
    amountCents: 15000,
  });
});

describe("listPayments", () => {
  it("lists completed payments newest first, with the net after refunds", async () => {
    const r = await listPayments(parsePaymentFilters({}), now);
    expect(r.rows.map((p) => p.clientName)).toEqual(["Ben Ortiz", "Ana Lopez", "Dan Fox", "Cara Diaz"]);
    expect(r.total).toBe(4);
    expect(r.netCents).toBe(15000 + 12000 + 10000);
    expect(r.rows[0]).toMatchObject({ method: "offsite", stripeId: null });
    expect(r.rows[1].stripeId).toMatch(/^cs_/);
  });

  it("filters by month in Richard's time zone, method and search", async () => {
    const dec = await listPayments(parsePaymentFilters({ period: "this_month" }), now);
    expect(dec.rows.map((p) => p.clientName)).toEqual(["Ben Ortiz", "Ana Lopez"]);
    const nov = await listPayments(parsePaymentFilters({ period: "last_month" }), now);
    expect(nov.rows.map((p) => p.clientName).sort()).toEqual(["Cara Diaz", "Dan Fox"]);

    const offsite = await listPayments(parsePaymentFilters({ method: "offsite" }), now);
    expect(offsite.rows.map((p) => p.clientName)).toEqual(["Ben Ortiz"]);
    const card = await listPayments(parsePaymentFilters({ method: "card" }), now);
    expect(card.total).toBe(3);

    expect((await listPayments(parsePaymentFilters({ q: "CARA" }), now)).total).toBe(1);
    expect((await listPayments(parsePaymentFilters({ q: "ben@" }), now)).total).toBe(1);
    // A % in the search is literal, not a wildcard.
    expect((await listPayments(parsePaymentFilters({ q: "%" }), now)).total).toBe(0);
  });

  it("ignores unknown filter values", () => {
    expect(parsePaymentFilters({ method: "bitcoin", period: "forever" })).toEqual({
      q: undefined,
      method: "all",
      period: "all",
    });
    expect(periodBounds("all", now)).toBeNull();
  });
});

describe("monthlyIncome", () => {
  it("splits card and off-site per month after refunds, and dates refunds by when they happened", async () => {
    const months = await monthlyIncome(now, 12);
    expect(months).toHaveLength(12);
    expect(months[0].month).toBe("2026-01");
    const dec = months[11];
    const nov = months[10];
    expect(dec).toMatchObject({ month: "2026-12", label: "Dec", cardCents: 15000, offsiteCents: 12000, refundedCents: 15000 });
    // Cara's refunded payment nets to zero in November; Dan's counts there.
    expect(nov).toMatchObject({ cardCents: 10000, offsiteCents: 0, refundedCents: 0 });
  });
});

describe("CSV", () => {
  it("neutralises cells a spreadsheet would run as formulas, and quotes commas", () => {
    expect(csvCell("=HYPERLINK(\"x\")")).toBe('"\'=HYPERLINK(""x"")"');
    expect(csvCell("+1")).toBe("'+1");
    expect(csvCell("Lopez, Ana")).toBe('"Lopez, Ana"');
    expect(csvCell(-5)).toBe("-5");
    expect(csvCell(null)).toBe("");
  });

  it("writes one row per payment with dollars and local dates", async () => {
    const { rows } = await listPayments(parsePaymentFilters({}), now);
    const csv = paymentsCsv(rows);
    const lines = csv.replace(/^﻿/, "").trim().split("\r\n");
    expect(lines[0]).toBe(
      "Paid on,Client,Email,Session,Session date,Method,Amount,Refunded,Refunded on,Net,Currency,Booking #,Stripe checkout",
    );
    expect(lines).toHaveLength(5);
    expect(lines.find((l) => l.includes("Ben Ortiz"))).toMatch(/^2026-12-05,Ben Ortiz,ben@example.com,Training session,2026-12-08,Off-site,120.00,,,120.00,USD,\d+,$/);
    expect(lines.find((l) => l.includes("Cara Diaz"))).toContain(",150.00,150.00,2026-12-03,0.00,");
    // Dan paid at 11 PM on Nov 30, Eastern.
    expect(lines.find((l) => l.includes("Dan Fox"))).toMatch(/^2026-11-30,/);
  });
});

describe("export route", () => {
  function req(role?: "client" | "agency", qs = "") {
    const headers: Record<string, string> = {};
    if (role) headers.cookie = `${ADMIN_SESSION_COOKIE}=${createSessionToken(role)}`;
    return new NextRequest(`http://localhost/api/admin/payments/export${qs}`, { headers });
  }

  it("refuses without an admin session", async () => {
    const { GET } = await import("@/app/api/admin/payments/export/route");
    expect((await GET(req())).status).toBe(401);
  });

  it("sends the filtered CSV as a download, never cached", async () => {
    const { GET } = await import("@/app/api/admin/payments/export/route");
    const res = await GET(req("client", "?method=offsite"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/csv");
    expect(res.headers.get("content-disposition")).toMatch(/attachment; filename="steady-climb-payments-all-\d{4}-\d{2}-\d{2}\.csv"/);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = await res.text();
    expect(body).toContain("Ben Ortiz");
    expect(body).not.toContain("Ana Lopez");
  });
});
