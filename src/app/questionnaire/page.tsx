import QuestionnaireForm, { type EditContext } from "@/components/questionnaire/QuestionnaireForm";
import { getQuestionnaireConfig, latestVersion } from "@/lib/questionnaireStore";
import { verifyQuestionnaireEditToken } from "@/lib/questionnaireToken";

export const dynamic = "force-dynamic";

// Pre-session questionnaire + waiver. Questions come from the agency-editable
// config. `?email=&booking=` pre-fills a new submission (from confirmation
// emails/pages and Richard's copied links); `?edit=<signed token>` reopens
// the client's latest answers so they can update them — saved as a new
// version, never overwriting the old one.
export default async function QuestionnairePage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; booking?: string; edit?: string }>;
}) {
  const sp = await searchParams;
  const config = await getQuestionnaireConfig();

  let edit: EditContext | null = null;
  let editLinkInvalid = false;
  if (sp.edit) {
    const payload = verifyQuestionnaireEditToken(sp.edit);
    const latest = payload ? await latestVersion(payload.rootId) : null;
    if (payload && latest && latest.clientEmail.toLowerCase() === payload.email.toLowerCase()) {
      const answers: Record<string, string> = {
        goals: latest.goals,
        activityLevel: latest.activityLevel,
        injuriesLimitations: latest.injuriesLimitations ?? "",
        availability: latest.availability ?? "",
      };
      for (const c of latest.customAnswers ?? []) answers[c.questionId] = c.answer;
      edit = { token: sp.edit, clientName: latest.clientName, clientEmail: latest.clientEmail, answers };
    } else {
      editLinkInvalid = true;
    }
  }

  const bookingId = sp.booking && /^\d+$/.test(sp.booking) ? Number(sp.booking) : undefined;
  return (
    <QuestionnaireForm
      config={config}
      prefillEmail={sp.email ?? ""}
      bookingId={bookingId}
      edit={edit}
      editLinkInvalid={editLinkInvalid}
    />
  );
}
