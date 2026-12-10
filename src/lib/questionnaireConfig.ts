import { z } from "zod";

// The pre-session questionnaire's questions, editable by both admin roles
// in /admin/questionnaires/edit. Plain module (no server/client deps) — used
// by the public form, the API's validation, and the admin editor alike.
//
// Four BUILT-IN questions map to fixed columns (the dashboard and prep
// checklist read them), so they can be reworded and reordered but not
// deleted; the two the DB requires (goals, activity level) also can't be
// hidden or made optional. CUSTOM questions are free to add/remove; their
// answers go to questionnaire_responses.custom_answers with a snapshot of
// the question text. Name, email, the waiver and the data-consent checkbox
// are NOT configurable — the waiver/consent wording needs legal sign-off.

export const BUILT_IN_KEYS = ["goals", "activityLevel", "injuriesLimitations", "availability"] as const;
export type BuiltInKey = (typeof BUILT_IN_KEYS)[number];
// Injuries are required too: Richard plans every first session around them,
// and a blank answer can't be told apart from "none".
const REQUIRED_BUILT_INS: BuiltInKey[] = ["goals", "activityLevel", "injuriesLimitations"];

export const QUESTION_TYPES = ["short", "long", "choice"] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export const LIMITS = {
  customQuestions: 20,
  label: 300,
  help: 500,
  options: 12,
  option: 100,
  answer: { short: 300, long: 2000, choice: 100 } satisfies Record<QuestionType, number>,
  title: 120,
  intro: 600,
};

const questionSchema = z.object({
  id: z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]{1,40}$/),
  label: z.string().trim().min(1).max(LIMITS.label),
  help: z.string().trim().max(LIMITS.help).optional(),
  type: z.enum(QUESTION_TYPES),
  options: z.array(z.string().trim().min(1).max(LIMITS.option)).max(LIMITS.options).optional(),
  required: z.boolean(),
  hidden: z.boolean().optional(),
  builtIn: z.enum(BUILT_IN_KEYS).optional(),
});

export const questionnaireConfigSchema = z.object({
  title: z.string().trim().min(1).max(LIMITS.title),
  intro: z.string().trim().max(LIMITS.intro),
  questions: z.array(questionSchema).max(BUILT_IN_KEYS.length + LIMITS.customQuestions),
});

export type QuestionDef = z.infer<typeof questionSchema>;
export type QuestionnaireConfig = z.infer<typeof questionnaireConfigSchema>;

export const DEFAULT_QUESTIONNAIRE_CONFIG: QuestionnaireConfig = {
  title: "Before we meet",
  intro: "A couple quick questions so our time together is built around you from the start.",
  questions: [
    { id: "goals", builtIn: "goals", type: "long", required: true, label: "What are you hoping to get out of training?" },
    { id: "activityLevel", builtIn: "activityLevel", type: "long", required: true, label: "How would you describe your current activity level?" },
    { id: "injuriesLimitations", builtIn: "injuriesLimitations", type: "long", required: true, label: "Any injuries or physical limitations I should know about?", help: "If there aren't any, just write \"None\"." },
    { id: "availability", builtIn: "availability", type: "long", required: false, label: "What does your availability generally look like?" },
  ],
};

// Repairs any config into a valid one: every built-in present exactly once
// with its fixed rules applied, custom ids unique, choice questions with at
// least two options. Unparseable input falls back to the default — a bad
// saved row must never take the public form down.
export function normalizeConfig(raw: unknown): QuestionnaireConfig {
  const parsed = questionnaireConfigSchema.safeParse(raw);
  if (!parsed.success) return structuredClone(DEFAULT_QUESTIONNAIRE_CONFIG);
  const seen = new Set<string>();
  const questions: QuestionDef[] = [];
  for (const q of parsed.data.questions) {
    if (seen.has(q.id)) continue;
    if (q.builtIn) {
      if (q.id !== q.builtIn) continue;
      const mustAnswer = REQUIRED_BUILT_INS.includes(q.builtIn);
      questions.push({
        ...q,
        type: "long",
        options: undefined,
        // A config saved before a built-in had help text picks up the default.
        help: q.help ?? DEFAULT_QUESTIONNAIRE_CONFIG.questions.find((d) => d.id === q.id)?.help,
        required: mustAnswer ? true : q.required,
        hidden: mustAnswer ? false : q.hidden,
      });
    } else {
      if ((BUILT_IN_KEYS as readonly string[]).includes(q.id)) continue;
      if (q.type === "choice" && (q.options?.length ?? 0) < 2) continue;
      questions.push({ ...q, options: q.type === "choice" ? q.options : undefined });
    }
    seen.add(q.id);
  }
  for (const def of DEFAULT_QUESTIONNAIRE_CONFIG.questions) {
    if (!seen.has(def.id)) questions.push({ ...def });
  }
  return { ...parsed.data, questions };
}

export function isRequiredBuiltIn(q: QuestionDef) {
  return !!q.builtIn && REQUIRED_BUILT_INS.includes(q.builtIn);
}

export function newQuestionId() {
  return `q_${Math.random().toString(36).slice(2, 10)}`;
}

export interface ValidatedAnswers {
  builtIn: Record<BuiltInKey, string | null>;
  custom: { questionId: string; label: string; answer: string }[];
}

// Checks a submission against the CURRENT config: required answered,
// lengths within limits, a choice must be one of its options. Answers to
// hidden or unknown questions are dropped, not stored.
export function validateAnswers(
  config: QuestionnaireConfig,
  answers: Record<string, unknown>,
): { ok: true; value: ValidatedAnswers } | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const builtIn = Object.fromEntries(BUILT_IN_KEYS.map((k) => [k, null])) as Record<BuiltInKey, string | null>;
  const custom: ValidatedAnswers["custom"] = [];

  for (const q of config.questions) {
    if (q.hidden) continue;
    const raw = answers[q.id];
    const value = typeof raw === "string" ? raw.trim() : "";
    if (!value) {
      if (q.required) errors[q.id] = "This one's required.";
      continue;
    }
    if (value.length > LIMITS.answer[q.type]) {
      errors[q.id] = `Please keep this under ${LIMITS.answer[q.type]} characters.`;
      continue;
    }
    if (q.type === "choice" && !q.options?.includes(value)) {
      errors[q.id] = "Please pick one of the options.";
      continue;
    }
    if (q.builtIn) builtIn[q.builtIn] = value;
    else custom.push({ questionId: q.id, label: q.label, answer: value });
  }
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value: { builtIn, custom } };
}
