import { NextRequest, NextResponse } from "next/server";
import { after } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { questionnaireResponses } from "@/lib/db/schema";
import { verifyTurnstile } from "@/lib/turnstile";
import { sendEmail } from "@/lib/email";

const bodySchema = z.object({
  clientEmail: z.email(),
  clientName: z.string().min(1).max(200),
  bookingId: z.number().int().positive().optional(),
  goals: z.string().min(1).max(2000),
  activityLevel: z.string().min(1).max(500),
  injuriesLimitations: z.string().max(2000).optional(),
  availability: z.string().max(500).optional(),
  waiverAccepted: z.literal(true, {
    error: "The liability waiver / PAR-Q must be accepted before submitting.",
  }),
  consentAccepted: z.literal(true, {
    error: "Consent to store this information must be accepted.",
  }),
  turnstileToken: z.string().min(1),
});

const TRAINER_NOTIFICATION_EMAIL = process.env.TRAINER_NOTIFICATION_EMAIL;

// Turnstile-protected, writes the pre-session questionnaire + waiver
// acceptance to the DB, and notifies the trainer — first paid session
// cannot be confirmed until this is submitted (Phase 1 / Cross-Cutting
// Requirements, prompt.md). The notification email is a background side
// effect and must use after(), not a bare unawaited Promise (Reliability
// Patterns) — the execution context can be frozen the instant this
// response returns.
export async function POST(req: NextRequest) {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "invalid payload", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { turnstileToken, ...data } = parsed.data;

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const humanVerified = await verifyTurnstile(turnstileToken, ip);
  if (!humanVerified) {
    return NextResponse.json(
      { error: "Turnstile verification failed" },
      { status: 403 },
    );
  }

  const [inserted] = await db
    .insert(questionnaireResponses)
    .values({
      clientEmail: data.clientEmail,
      clientName: data.clientName,
      bookingId: data.bookingId ?? null,
      goals: data.goals,
      activityLevel: data.activityLevel,
      injuriesLimitations: data.injuriesLimitations ?? null,
      availability: data.availability ?? null,
      consentBasis: "questionnaire_form_submission",
      waiverSignedAt: new Date(),
    })
    .returning({ id: questionnaireResponses.id });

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
      subject: `New questionnaire submitted — ${data.clientName}`,
      html: `
        <p><strong>${data.clientName}</strong> (${data.clientEmail}) just completed their pre-session questionnaire.</p>
        <p><strong>Goals:</strong> ${data.goals}</p>
        <p><strong>Activity level:</strong> ${data.activityLevel}</p>
        <p><strong>Injuries/limitations:</strong> ${data.injuriesLimitations ?? "None noted"}</p>
        <p><strong>Availability:</strong> ${data.availability ?? "Not specified"}</p>
        <p>Waiver accepted at submission time.</p>
      `,
    });

    // Bounced/failed notification email should alert the trainer, not fail
    // silently (Cross-Cutting Requirements: Failure & edge-case handling) —
    // logged here; a real deployment should route this to an actual alert
    // channel (Slack/paging), not just server logs.
    if (!result.success) {
      console.error(
        `[questionnaire] Failed to notify trainer of submission ${inserted.id}:`,
        result.error,
      );
    }
  });

  return NextResponse.json({ success: true }, { status: 201 });
}
