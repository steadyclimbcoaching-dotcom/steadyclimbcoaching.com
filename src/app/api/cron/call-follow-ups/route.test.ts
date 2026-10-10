import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { bookings, notificationFailures, questionnaireResponses } from "@/lib/db/schema";
import { truncateTestTables } from "@/test/dbHelpers";

const sendEmailMock = vi.hoisted(() => vi.fn(async () => ({ success: true as const })));
vi.mock("@/lib/email", () => ({ sendEmail: sendEmailMock }));

const NOW = new Date("2026-09-10T16:00:00.000Z");
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 60 * 60_000);

let slot = 0;
function call(over: Partial<typeof bookings.$inferInsert> & { endedHoursAgo: number }) {
  const { endedHoursAgo, ...rest } = over;
  const end = hoursAgo(endedHoursAgo);
  slot += 1;
  return {
    sessionType: "discovery_call",
    status: "confirmed",
    clientName: "Client",
    clientEmail: `client${slot}@example.com`,
    scheduledStart: new Date(end.getTime() - 15 * 60_000),
    scheduledEnd: end,
    ...rest,
  };
}

function cronRequest(auth = `Bearer ${process.env.CRON_SECRET}`) {
  return new NextRequest("http://localhost/api/cron/call-follow-ups", { headers: { authorization: auth } });
}

beforeEach(async () => {
  await truncateTestTables();
  sendEmailMock.mockClear();
  slot = 0;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("GET /api/cron/call-follow-ups", () => {
  it("rejects calls without the cron secret", async () => {
    const { GET } = await import("./route");
    expect((await GET(cronRequest("Bearer wrong"))).status).toBe(401);
  });

  it("emails each due caller exactly once, with the questionnaire link only if it's missing", async () => {
    const [due, dueWithQ, tooRecent, tooOld, alreadyClient] = await db
      .insert(bookings)
      .values([
        call({ clientName: "Ana Lopez", endedHoursAgo: 3 }),
        call({ clientName: "Ben Q", clientEmail: "ben@example.com", endedHoursAgo: 4 }),
        call({ endedHoursAgo: 1 }), // call ended under 2h ago — not yet
        call({ endedHoursAgo: 24 * 5 }), // older than the 3-day reach-back
        call({ clientEmail: "paid@example.com", endedHoursAgo: 5 }),
      ])
      .returning();
    await db.insert(bookings).values({
      sessionType: "training_session",
      status: "confirmed",
      clientName: "Paid",
      clientEmail: "PAID@example.com",
      scheduledStart: new Date(NOW.getTime() + 48 * 60 * 60_000),
      scheduledEnd: new Date(NOW.getTime() + 49 * 60 * 60_000),
    });
    await db.insert(questionnaireResponses).values({
      clientEmail: "ben@example.com",
      clientName: "Ben Q",
      goals: "Strength",
      activityLevel: "Moderate",
      consentBasis: "questionnaire_form_submission",
    });

    const { GET } = await import("./route");
    const res = await GET(cronRequest());
    expect(await res.json()).toEqual({ claimed: 3, sent: 2 });

    const sentTo = sendEmailMock.mock.calls.map((c) => (c as unknown as [{ to: string; html: string }])[0]);
    expect(sentTo.map((e) => e.to).sort()).toEqual([due.clientEmail, dueWithQ.clientEmail].sort());
    const ana = sentTo.find((e) => e.to === due.clientEmail)!;
    expect(ana.html).toContain("Hi Ana,");
    expect(ana.html).toContain("/#book-session");
    expect(ana.html).toContain("/questionnaire?email=");
    expect(sentTo.find((e) => e.to === dueWithQ.clientEmail)!.html).not.toContain("/questionnaire?");

    // Already-paying client: claimed (so never re-checked) but not emailed.
    const [paidRow] = await db.select().from(bookings).where(eq(bookings.id, alreadyClient.id));
    expect(paidRow.followUpSentAt).not.toBeNull();
    for (const untouched of [tooRecent, tooOld]) {
      const [row] = await db.select().from(bookings).where(eq(bookings.id, untouched.id));
      expect(row.followUpSentAt).toBeNull();
    }

    // A second run sends nothing new.
    sendEmailMock.mockClear();
    expect(await (await GET(cronRequest())).json()).toEqual({ claimed: 0, sent: 0 });
    expect(sendEmailMock).not.toHaveBeenCalled();
  });

  it("records a failed send for the admin dashboard instead of retrying it every run", async () => {
    await db.insert(bookings).values(call({ clientName: "Cy", clientEmail: "cy@example.com", endedHoursAgo: 3 }));
    sendEmailMock.mockResolvedValueOnce({ success: false, error: "provider down" } as never);

    const { GET } = await import("./route");
    expect(await (await GET(cronRequest())).json()).toEqual({ claimed: 1, sent: 0 });
    const failures = await db.select().from(notificationFailures);
    expect(failures).toHaveLength(1);
    expect(failures[0]).toMatchObject({ context: "call_follow_up", recipientEmail: "cy@example.com" });

    sendEmailMock.mockClear();
    await GET(cronRequest());
    expect(sendEmailMock).not.toHaveBeenCalled();
  });

  it("escapes a name containing HTML", async () => {
    await db.insert(bookings).values(call({ clientName: "<b>Eve</b> X", endedHoursAgo: 3 }));
    const { GET } = await import("./route");
    await GET(cronRequest());
    const html = (sendEmailMock.mock.calls[0] as unknown as [{ html: string }])[0].html;
    expect(html).toContain("Hi &lt;b&gt;Eve&lt;/b&gt;,");
    expect(html).not.toContain("<b>Eve</b>");
  });
});
