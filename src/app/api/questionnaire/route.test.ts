import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { questionnaireResponses, siteSections } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { truncateTestTables } from "@/test/dbHelpers";
import { flushAfterCallbacks } from "@/test/afterMock";
import { DEFAULT_QUESTIONNAIRE_CONFIG } from "@/lib/questionnaireConfig";
import { createQuestionnaireEditToken } from "@/lib/questionnaireToken";

vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  const { mockAfter } = await import("@/test/afterMock");
  return { ...actual, after: mockAfter };
});
const sendEmailMock = vi.hoisted(() => vi.fn(async () => ({ success: true as const })));
vi.mock("@/lib/email", () => ({ sendEmail: sendEmailMock }));
// Never call Cloudflare from tests.
vi.mock("@/lib/turnstile", () => ({ verifyTurnstile: vi.fn(async () => true) }));

const base = {
  clientEmail: "ana@example.com",
  clientName: "Ana Lopez",
  waiverAccepted: true,
  consentAccepted: true,
  turnstileToken: "test",
};

async function post(body: unknown) {
  const { POST } = await import("./route");
  const res = await POST(
    new NextRequest("http://localhost/api/questionnaire", { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }),
  );
  await flushAfterCallbacks();
  return { status: res.status, body: await res.json() };
}

beforeEach(async () => {
  await truncateTestTables();
  await db.delete(siteSections).where(eq(siteSections.key, "questionnaire_config"));
  sendEmailMock.mockClear();
  await db.insert(siteSections).values({
    key: "questionnaire_config",
    sortOrder: 0,
    content: {
      ...DEFAULT_QUESTIONNAIRE_CONFIG,
      questions: [
        ...DEFAULT_QUESTIONNAIRE_CONFIG.questions,
        { id: "q_source", label: "How did you hear about me?", type: "choice", options: ["Instagram", "Friend"], required: true },
      ],
    },
  });
});

// site_sections isn't in the shared truncate list — don't leave this behind.
afterAll(async () => {
  await db.delete(siteSections).where(eq(siteSections.key, "questionnaire_config"));
});

describe("POST /api/questionnaire", () => {
  it("stores built-in and custom answers, and returns an edit token", async () => {
    const r = await post({ ...base, answers: { goals: "Strength", activityLevel: "Low", injuriesLimitations: "None", q_source: "Instagram" } });
    expect(r.status).toBe(201);
    expect(typeof r.body.editToken).toBe("string");
    const [row] = await db.select().from(questionnaireResponses);
    expect(row).toMatchObject({ goals: "Strength", rootResponseId: null });
    expect(row.customAnswers).toEqual([{ questionId: "q_source", label: "How did you hear about me?", answer: "Instagram" }]);
    const html = (sendEmailMock.mock.calls[0] as unknown as [{ html: string }])[0].html;
    expect(html).toContain("How did you hear about me?");
  });

  it("rejects a missing required custom answer with a field error", async () => {
    const r = await post({ ...base, answers: { goals: "Strength", activityLevel: "Low", injuriesLimitations: "None" } });
    expect(r.status).toBe(400);
    expect(r.body.fieldErrors).toHaveProperty("q_source");
    expect(await db.select().from(questionnaireResponses)).toHaveLength(0);
  });

  it("an edit adds a new version to the same chain, keeps the original, and can't change the email", async () => {
    const first = await post({ ...base, answers: { goals: "Strength", activityLevel: "Low", injuriesLimitations: "None", q_source: "Instagram" } });
    const second = await post({
      ...base,
      clientEmail: "attacker@example.com",
      answers: { goals: "Run a 10k", activityLevel: "Moderate", injuriesLimitations: "None", q_source: "Friend" },
      editToken: first.body.editToken,
    });
    expect(second.status).toBe(201);
    const rows = await db.select().from(questionnaireResponses).orderBy(questionnaireResponses.id);
    expect(rows).toHaveLength(2);
    expect(rows[0].goals).toBe("Strength"); // original untouched
    expect(rows[1]).toMatchObject({ goals: "Run a 10k", rootResponseId: rows[0].id, clientEmail: "ana@example.com" });

    // An old link still edits the LATEST version of the chain.
    const third = await post({ ...base, answers: { goals: "Marathon", activityLevel: "High", injuriesLimitations: "None", q_source: "Friend" }, editToken: first.body.editToken });
    expect(third.status).toBe(201);
    const all = await db.select().from(questionnaireResponses);
    expect(all.filter((r) => r.rootResponseId === rows[0].id)).toHaveLength(2);
  });

  it("refuses a forged or mismatched edit token", async () => {
    const first = await post({ ...base, answers: { goals: "Strength", activityLevel: "Low", injuriesLimitations: "None", q_source: "Instagram" } });
    const [row] = await db.select().from(questionnaireResponses);
    const wrongEmail = createQuestionnaireEditToken(row.id, "someone@else.com");
    for (const editToken of [wrongEmail, `${first.body.editToken}x`]) {
      const r = await post({ ...base, answers: { goals: "x", activityLevel: "y", injuriesLimitations: "None", q_source: "Friend" }, editToken });
      expect(r.status).toBe(400);
    }
    expect(await db.select().from(questionnaireResponses)).toHaveLength(1);
  });
});
