import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { bookings, checkoutSessions, notificationFailures } from "@/lib/db/schema";
import { truncateTestTables } from "@/test/dbHelpers";
import { ADMIN_SESSION_COOKIE, createSessionToken } from "@/lib/adminAuth";
import { getAttentionItems } from "./attention";

const hours = (h: number) => new Date(Date.now() + h * 3_600_000);

async function booking(values: Partial<typeof bookings.$inferInsert> & { startInHours: number }) {
  const { startInHours, ...rest } = values;
  const [b] = await db
    .insert(bookings)
    .values({
      sessionType: "training_session",
      scheduledStart: hours(startInHours),
      scheduledEnd: hours(startInHours + 1),
      clientName: "Ana Lopez",
      clientEmail: "ana@example.com",
      status: "confirmed",
      ...rest,
    })
    .returning();
  return b;
}

async function payment(bookingId: number, over: Partial<typeof checkoutSessions.$inferInsert> = {}) {
  await db.insert(checkoutSessions).values({
    stripeCheckoutSessionId: `cs_${bookingId}_${Math.random()}`,
    clientEmail: "ana@example.com",
    kind: "one_time_session",
    status: "completed",
    bookingId,
    amountCents: 15000,
    currency: "usd",
    completedAt: hours(-30),
    ...over,
  });
}

beforeEach(async () => {
  await truncateTestTables();
  await db.delete(notificationFailures);
});

describe("getAttentionItems", () => {
  it("is empty when nothing needs doing", async () => {
    const ok = await booking({ startInHours: 48 });
    await payment(ok.id);
    expect(await getAttentionItems()).toEqual([]);
  });

  it("lists an email that didn't send until it's acknowledged", async () => {
    const [f] = await db
      .insert(notificationFailures)
      .values({ context: "booking_confirmation", recipientEmail: "ana@example.com", errorMessage: "timeout" })
      .returning();
    expect(await getAttentionItems()).toMatchObject([
      { kind: "email_failed", title: "The booking confirmation didn't send", href: "/admin#failed-notifications" },
    ]);
    await db.update(notificationFailures).set({ acknowledgedAt: new Date() }).where(eq(notificationFailures.id, f.id));
    expect(await getAttentionItems()).toEqual([]);
  });

  it("lists a card payment on a cancelled booking until it's refunded, once, even with the webhook's own record", async () => {
    const b = await booking({ startInHours: 24, status: "cancelled" });
    await payment(b.id);
    await db
      .insert(notificationFailures)
      .values({ context: "paid_after_cancel", recipientEmail: "ana@example.com", errorMessage: "paid after cancel", bookingId: b.id });
    const items = await getAttentionItems();
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ kind: "refund_owed", title: "Refund Ana Lopez $150" });
    expect(items[0].href).toBe("/admin/bookings?when=any&status=cancelled&q=ana%40example.com");

    await db.update(checkoutSessions).set({ refundedAt: new Date(), refundedCents: 15000 });
    expect(await getAttentionItems()).toEqual([]);
  });

  it("never asks to refund an off-site payment through the site", async () => {
    const b = await booking({ startInHours: 24, status: "cancelled", source: "admin", manualPayment: "offsite" });
    await payment(b.id, { kind: "offsite", stripeCheckoutSessionId: "offsite_x" });
    expect(await getAttentionItems()).toEqual([]);
  });

  it("lists a past session added as not paid yet, until it's marked paid; upcoming ones can wait", async () => {
    const past = await booking({ startInHours: -26, source: "admin", manualPayment: "unpaid" });
    await booking({ startInHours: 26, source: "admin", manualPayment: "unpaid", clientEmail: "ben@example.com" });
    expect(await getAttentionItems()).toMatchObject([
      { kind: "unpaid", title: "Ana Lopez hasn't paid yet", href: "/admin/clients/ana%40example.com" },
    ]);
    await payment(past.id, { kind: "offsite", stripeCheckoutSessionId: "offsite_y" });
    expect(await getAttentionItems()).toEqual([]);
  });
});

describe("attention API", () => {
  const req = (role?: "client" | "agency") =>
    new NextRequest("http://localhost/api/admin/attention", {
      headers: role ? { cookie: `${ADMIN_SESSION_COOKIE}=${createSessionToken(role)}` } : {},
    });

  it("refuses without an admin session", async () => {
    const { GET } = await import("@/app/api/admin/attention/route");
    expect((await GET(req())).status).toBe(401);
  });

  it("returns the items, never cached", async () => {
    await db
      .insert(notificationFailures)
      .values({ context: "call_follow_up", recipientEmail: "ben@example.com", errorMessage: "x" });
    const { GET } = await import("@/app/api/admin/attention/route");
    const res = await GET(req("client"));
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = await res.json();
    expect(body.items).toHaveLength(1);
    expect(body.items[0]).toMatchObject({ kind: "email_failed", title: "The follow-up email after the call didn't send" });
    expect(typeof body.items[0].at).toBe("string");
  });
});
