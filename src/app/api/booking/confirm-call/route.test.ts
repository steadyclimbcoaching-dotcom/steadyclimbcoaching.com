import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { availabilityRules } from "@/lib/db/schema";
import { truncateTestTables } from "@/test/dbHelpers";
import { flushAfterCallbacks } from "@/test/afterMock";
import { createCallRequestToken } from "@/lib/callRequestToken";
import { getAvailableSlots } from "@/lib/availability";

vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  const { mockAfter } = await import("@/test/afterMock");
  return { ...actual, after: mockAfter };
});

const sendEmailMock = vi.hoisted(() => vi.fn(async () => ({ success: true as const })));
vi.mock("@/lib/email", () => ({ sendEmail: sendEmailMock }));

const NOW = new Date("2026-09-10T16:00:00.000Z");

beforeEach(async () => {
  await truncateTestTables();
  sendEmailMock.mockClear();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  await db.insert(availabilityRules).values(
    Array.from({ length: 7 }, (_, dayOfWeek) => ({ dayOfWeek, startMinutes: 0, endMinutes: 24 * 60, active: true })),
  );
});

afterEach(() => {
  vi.useRealTimers();
});

describe("POST /api/booking/confirm-call", () => {
  it("offers the questionnaire both on the confirmation page and in the confirmation email", async () => {
    const [{ slots }] = await getAvailableSlots("discovery_call");
    const token = createCallRequestToken({
      email: "ana+test@example.com",
      name: "Ana Lopez",
      videoProvider: "in_person",
      slot: slots[0],
      exp: Math.floor(NOW.getTime() / 1000) + 3600,
    });

    const { POST } = await import("./route");
    const res = await POST(
      new NextRequest("http://localhost/api/booking/confirm-call", {
        method: "POST",
        body: JSON.stringify({ token }),
        headers: { "Content-Type": "application/json" },
      }),
    );
    await flushAfterCallbacks();

    expect(res.status).toBe(200);
    const body = await res.json();
    // Relative path for the on-page button; email address URL-encoded.
    expect(body.questionnairePath).toMatch(/^\/questionnaire\?email=ana%2Btest%40example\.com&booking=\d+$/);

    const sent = (sendEmailMock.mock.calls as unknown as [{ to: string; html: string }][]).map((c) => c[0]);
    const clientEmails = sent.filter((e) => e.to === "ana+test@example.com");
    expect(clientEmails).toHaveLength(1);
    // Richard's inbox hears about it too.
    expect(sent.some((e) => e.to === "info@steadyclimbcoaching.com")).toBe(true);
    const email = clientEmails[0];
    expect(email.html).toContain(body.questionnairePath);
    expect(email.html).toContain("Fill out your pre-session questionnaire");
  });
});
