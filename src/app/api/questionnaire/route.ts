import { NextRequest, NextResponse } from "next/server";
import { after } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { questionnaireResponses } from "@/lib/db/schema";
import { verifyTurnstile } from "@/lib/turnstile";
import { sendEmail } from "@/lib/email";
import { escapeHtml } from "@/lib/bookingEmails";
import { validateAnswers, type QuestionnaireConfig, type ValidatedAnswers } from "@/lib/questionnaireConfig";
import { getQuestionnaireConfig, latestVersion, rootIdOf } from "@/lib/questionnaireStore";
import { createQuestionnaireEditToken, verifyQuestionnaireEditToken } from "@/lib/questionnaireToken";

const bodySchema = z.object({
  clientEmail: z.email(),
  clientName: z.string().trim().min(1).max(200),
  bookingId: z.number().int().positive().optional(),
  // Keyed by question id; checked against the current config below.
  answers: z.record(z.string(), z.string().max(5000)),
  waiverAccepted: z.literal(true, {
    error: "The liability waiver / PAR-Q must be accepted before submitting.",
  }),
  consentAccepted: z.literal(true, {
    error: "Consent to store this information must be accepted.",
  }),
  turnstileToken: z.string().min(1),
  // Present when the client is updating earlier answers via their edit link.
  editToken: z.string().max(2000).optional(),
});

const TRAINER_NOTIFICATION_EMAIL = process.env.TRAINER_NOTIFICATION_EMAIL;

// Turnstile-protected, writes the pre-session questionnaire + waiver
// acceptance to the DB, and notifies the trainer. Questions come from the
// agency-editable config (lib/questionnaireConfig.ts). An edit (valid
// editToken) never overwrites: it inserts a new version in the same chain,
// keeping the client's original email and booking link. The notification
// email is a background side effect and must use after(), not a bare
// unawaited Promise (Reliability Patterns).
export async function POST(req: NextRequest) {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "invalid payload", details: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const { turnstileToken, editToken, ...data } = parsed.data;

  let previous = null;
  if (editToken) {
    const edit = verifyQuestionnaireEditToken(editToken);
    previous = edit ? await latestVersion(edit.rootId) : null;
    if (!edit || !previous || previous.clientEmail.toLowerCase() !== edit.email.toLowerCase()) {
      return NextResponse.json({ error: "This edit link is invalid or has expired." }, { status: 400 });
    }
  }

  const config = await getQuestionnaireConfig();
  const checked = validateAnswers(config, data.answers);
  if (!checked.ok) {
    return NextResponse.json({ error: "Please check the highlighted answers.", fieldErrors: checked.errors }, { status: 400 });
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (!(await verifyTurnstile(turnstileToken, ip))) {
    return NextResponse.json({ error: "Turnstile verification failed" }, { status: 403 });
  }

  const { builtIn, custom } = checked.value;
  const clientEmail = previous?.clientEmail ?? data.clientEmail;
  const [inserted] = await db
    .insert(questionnaireResponses)
    .values({
      clientEmail,
      clientName: data.clientName,
      bookingId: previous ? previous.bookingId : (data.bookingId ?? null),
      goals: builtIn.goals!,
      activityLevel: builtIn.activityLevel!,
      injuriesLimitations: builtIn.injuriesLimitations,
      availability: builtIn.availability,
      customAnswers: custom.length ? custom : null,
      rootResponseId: previous ? rootIdOf(previous) : null,
      consentBasis: "questionnaire_form_submission",
      waiverSignedAt: new Date(),
    })
    .returning({ id: questionnaireResponses.id });

  const rootId = previous ? rootIdOf(previous) : inserted.id;

  after(async () => {
    if (!TRAINER_NOTIFICATION_EMAIL) {
      console.error(
        "[questionnaire] TRAINER_NOTIFICATION_EMAIL not configured — trainer was not notified of submission",
        inserted.id,
      );
      return;
    }
    const result = await sendEmail({
      to: TRAINER_NOTIFICATION_EMAIL,
      subject: `${previous ? "Questionnaire updated" : "New questionnaire submitted"} — ${data.clientName}`,
      html: trainerEmailHtml(config, data.clientName, clientEmail, checked.value, !!previous),
    });
    if (!result.success) {
      console.error(`[questionnaire] Failed to notify trainer of submission ${inserted.id}:`, result.error);
    }
  });

  // The edit token lets the client come back and change their answers.
  return NextResponse.json(
    { success: true, editToken: createQuestionnaireEditToken(rootId, clientEmail) },
    { status: 201 },
  );
}

function trainerEmailHtml(
  config: QuestionnaireConfig,
  name: string,
  email: string,
  answers: ValidatedAnswers,
  isUpdate: boolean,
): string {
  const rows = config.questions
    .filter((q) => !q.hidden)
    .map((q) => {
      const answer = q.builtIn ? answers.builtIn[q.builtIn] : answers.custom.find((c) => c.questionId === q.id)?.answer;
      return `<p><strong>${escapeHtml(q.label)}</strong><br />${answer ? escapeHtml(answer) : "<em>Not answered</em>"}</p>`;
    })
    .join("");
  return `
    <p><strong>${escapeHtml(name)}</strong> (${escapeHtml(email)}) ${
      isUpdate ? "updated their pre-session questionnaire." : "just completed their pre-session questionnaire."
    }</p>
    ${rows}
    <p>Waiver accepted at submission time.</p>
  `;
}
