import { describe, expect, it } from "vitest";
import { DEFAULT_QUESTIONNAIRE_CONFIG, normalizeConfig, validateAnswers, type QuestionnaireConfig } from "./questionnaireConfig";
import { createQuestionnaireEditToken, verifyQuestionnaireEditToken } from "./questionnaireToken";
import { createCallRequestToken } from "./callRequestToken";

const withCustom: QuestionnaireConfig = {
  ...DEFAULT_QUESTIONNAIRE_CONFIG,
  questions: [
    ...DEFAULT_QUESTIONNAIRE_CONFIG.questions,
    { id: "q_source", label: "How did you hear about me?", type: "choice", options: ["Instagram", "Friend"], required: true },
    { id: "q_extra", label: "Anything else?", type: "short", required: false },
  ],
};

describe("normalizeConfig", () => {
  it("keeps the required built-ins required and visible, whatever was saved", () => {
    const c = normalizeConfig({
      ...DEFAULT_QUESTIONNAIRE_CONFIG,
      questions: DEFAULT_QUESTIONNAIRE_CONFIG.questions.map((q) => ({ ...q, required: false, hidden: true })),
    });
    const goals = c.questions.find((q) => q.id === "goals")!;
    expect(goals).toMatchObject({ required: true, hidden: false });
    expect(c.questions.find((q) => q.id === "injuriesLimitations")).toMatchObject({ required: true, hidden: false });
    // Optional built-ins may be hidden.
    expect(c.questions.find((q) => q.id === "availability")!.hidden).toBe(true);
  });

  it("restores missing built-ins, drops duplicates and choice questions without options", () => {
    const c = normalizeConfig({
      title: "T",
      intro: "",
      questions: [
        { id: "q_a", label: "A", type: "short", required: false },
        { id: "q_a", label: "dup", type: "short", required: false },
        { id: "q_b", label: "B", type: "choice", options: ["only one"], required: false },
      ],
    });
    expect(c.questions.map((q) => q.id)).toEqual(["q_a", "goals", "activityLevel", "injuriesLimitations", "availability"]);
  });

  it("falls back to the default for garbage", () => {
    expect(normalizeConfig({ nope: true })).toEqual(DEFAULT_QUESTIONNAIRE_CONFIG);
  });
});

describe("validateAnswers", () => {
  it("maps built-ins to columns and keeps custom answers with their question text", () => {
    const r = validateAnswers(withCustom, { goals: " Strength ", activityLevel: "Low", injuriesLimitations: "None", q_source: "Friend", q_hack: "ignored" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.builtIn).toMatchObject({ goals: "Strength", activityLevel: "Low", injuriesLimitations: "None", availability: null });
    expect(r.value.custom).toEqual([{ questionId: "q_source", label: "How did you hear about me?", answer: "Friend" }]);
  });

  it("rejects a missing required answer and a choice that isn't an option", () => {
    const r = validateAnswers(withCustom, { goals: "x", q_source: "TikTok" });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(Object.keys(r.errors).sort()).toEqual(["activityLevel", "injuriesLimitations", "q_source"]);
  });
});

describe("questionnaire edit tokens", () => {
  it("round-trips and rejects tampering", () => {
    const t = createQuestionnaireEditToken(42, "a@example.com");
    expect(verifyQuestionnaireEditToken(t)).toMatchObject({ rootId: 42, email: "a@example.com" });
    const [body, sig] = t.split(".");
    const forged = Buffer.from(JSON.stringify({ purpose: "questionnaire_edit", rootId: 1, email: "a@example.com", exp: 9e9 })).toString("base64url");
    expect(verifyQuestionnaireEditToken(`${forged}.${sig}`)).toBeNull();
    expect(verifyQuestionnaireEditToken(`${body}.deadbeef`)).toBeNull();
  });

  it("never accepts a free-call booking link signed with the same base secret", () => {
    const callToken = createCallRequestToken({ email: "a@example.com", name: "A", videoProvider: "in_person", slot: new Date().toISOString(), exp: 9e9 });
    expect(verifyQuestionnaireEditToken(callToken)).toBeNull();
  });
});
