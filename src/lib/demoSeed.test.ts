import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { eq, sql } from "drizzle-orm";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { bookings, checkoutSessions, integrationSettings, pageBlocks } from "@/lib/db/schema";
import { truncateTestTables } from "@/test/dbHelpers";

// Everything in this file runs as the demo site.
vi.mock("@/lib/brand", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/brand")>();
  return { ...actual, IS_DEMO: true, SITE_PROFILE: "demo" };
});
vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  const { mockAfter } = await import("@/test/afterMock");
  return { ...actual, after: mockAfter };
});

const { seedDemoData, resetDemoIfStale, lastDemoSeed } = await import("./demoSeed");

const count = async (q: ReturnType<typeof sql>) => Number(((await db.execute(q)) as unknown as { n: string }[])[0].n);

beforeEach(async () => {
  await truncateTestTables();
  await db.delete(integrationSettings);
});
afterEach(() => vi.useRealTimers());

describe("seedDemoData", () => {
  it("fills every admin view with made-up, current-looking data", async () => {
    const now = new Date();
    await seedDemoData(now);

    expect(await count(sql`select count(*) as n from page_blocks`)).toBe(8);
    expect(await count(sql`select count(*) as n from bookings where client_email not like '%@example.com'`)).toBe(0);
    expect(await count(sql`select count(*) as n from bookings where status = 'confirmed' and scheduled_start > now()`)).toBeGreaterThan(5);
    expect(await count(sql`select count(*) as n from bookings where status = 'confirmed' and scheduled_start < now()`)).toBeGreaterThan(50);
    expect(await count(sql`select count(*) as n from checkout_sessions where refunded_at is not null`)).toBe(1);

    const { listClients } = await import("@/lib/clientList");
    const { reachOut } = await listClients({});
    expect(reachOut.lapsed).toBe(2);
    expect(reachOut.cold).toBe(4); // incl. the cancelled-and-refunded client

    const { getAttentionItems } = await import("@/lib/attention");
    const kinds = (await getAttentionItems()).map((i) => i.kind).sort();
    expect(kinds).toEqual(["email_failed", "unpaid"]);

    const { getGoalProgress } = await import("@/lib/incomeGoal");
    const goal = await getGoalProgress(now);
    expect(goal.goalCents).toBe(400_000);
    expect(goal.earnedCents).toBeGreaterThan(0);
    expect(await lastDemoSeed()).toEqual(now);
  });

  it("replaces the data on a reseed instead of adding to it", async () => {
    await seedDemoData();
    const first = await count(sql`select count(*) as n from bookings`);
    await db.insert(pageBlocks).values({ blockType: "hero", content: {}, sortOrder: 99 });
    await seedDemoData();
    expect(await count(sql`select count(*) as n from bookings`)).toBe(first);
    expect(await count(sql`select count(*) as n from page_blocks`)).toBe(8);
  });

  it("keeps a two-step sign-in set up by the agency", async () => {
    await db.insert(integrationSettings).values({ key: "mfa:agency", value: "x" });
    await seedDemoData();
    expect(await db.select().from(integrationSettings).where(eq(integrationSettings.key, "mfa:agency"))).toHaveLength(1);
  });
});

describe("resetDemoIfStale", () => {
  it("seeds an empty demo, then waits a day before reseeding", async () => {
    const t0 = new Date("2026-12-01T12:00:00Z");
    expect(await resetDemoIfStale(t0)).toBe(true);
    expect(await resetDemoIfStale(new Date(t0.getTime() + 23 * 3_600_000))).toBe(false);
    expect(await resetDemoIfStale(new Date(t0.getTime() + 25 * 3_600_000))).toBe(true);
  });
});

describe("demo behaviour", () => {
  it("never sends email", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const { sendEmail } = await import("@/lib/email");
    expect(await sendEmail({ to: "someone@gmail.com", subject: "Hi", html: "<p>Hi</p>" })).toEqual({
      success: true,
      provider: "demo",
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("books a paid session without a card and lands on the confirmation page", async () => {
    await seedDemoData();
    const { getAvailableSlots } = await import("@/lib/availability");
    const slot = (await getAvailableSlots("training_session")).flatMap((d) => d.slots)[0];
    expect(slot).toBeTruthy();
    const { POST } = await import("@/app/api/booking/route");
    const res = await POST(
      new NextRequest("http://localhost/api/booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "training_session", startTime: slot, clientName: "Visitor", clientEmail: "visitor@example.com" }),
      }),
    );
    const body = await res.json();
    expect(body.status).toBe("pending_payment");
    expect(body.checkoutUrl).toMatch(/^\/booking-confirmed\?session_id=cs_test_demo[a-f0-9]+$/);
    const [b] = await db.select().from(bookings).where(eq(bookings.clientEmail, "visitor@example.com"));
    expect(b.status).toBe("confirmed");
    const [c] = await db.select().from(checkoutSessions).where(eq(checkoutSessions.bookingId, b.id));
    expect(c).toMatchObject({ status: "completed", amountCents: 9500 });
  });

  it("refunds a cancelled session without calling Stripe", async () => {
    await seedDemoData();
    const [paid] = await db
      .select({ id: bookings.id })
      .from(bookings)
      .innerJoin(checkoutSessions, eq(checkoutSessions.bookingId, bookings.id))
      .where(sql`${bookings.status} = 'confirmed' and ${bookings.scheduledStart} > now() and ${checkoutSessions.kind} = 'one_time_session'`)
      .limit(1);
    const { cancelBooking } = await import("@/lib/bookingCancellation");
    const result = await cancelBooking(paid.id, { notifyClient: true, refund: true });
    expect(result).toMatchObject({ ok: true, refund: { status: "refunded", amountCents: 9500 } });
  });

  it("signs anyone into the coach's admin with one click", async () => {
    const { POST } = await import("@/app/api/admin/login/demo/route");
    const res = await POST(new NextRequest("http://localhost/api/admin/login/demo", { method: "POST" }));
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("http://localhost/admin");
    const { getSessionRole, ADMIN_SESSION_COOKIE } = await import("@/lib/adminAuth");
    expect(getSessionRole(res.cookies.get(ADMIN_SESSION_COOKIE)?.value)).toBe("client");
    expect(await lastDemoSeed()).not.toBeNull();
  });
});

describe("demo locks", () => {
  it("blocks changes to the public pages, settings and sign-in, not the day-to-day work", async () => {
    const { isDemoLocked } = await import("@/proxy");
    expect(isDemoLocked("/api/admin/blocks/3", "PATCH")).toBe(true);
    expect(isDemoLocked("/api/admin/sections/hero", "PUT")).toBe(true);
    expect(isDemoLocked("/api/admin/settings/pixels", "POST")).toBe(true);
    expect(isDemoLocked("/api/admin/upload-photo", "POST")).toBe(true);
    expect(isDemoLocked("/api/admin/login", "POST")).toBe(true);
    expect(isDemoLocked("/api/admin/login/demo", "POST")).toBe(false);
    expect(isDemoLocked("/api/admin/blocks", "GET")).toBe(false);
    expect(isDemoLocked("/api/admin/client-tags", "POST")).toBe(false);
    expect(isDemoLocked("/api/admin/bookings/4/cancel", "POST")).toBe(false);
  });
});
