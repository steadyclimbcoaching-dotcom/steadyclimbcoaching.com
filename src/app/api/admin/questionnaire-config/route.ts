import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedAdminRequest } from "@/lib/adminAuth";
import { questionnaireConfigSchema, normalizeConfig, LIMITS } from "@/lib/questionnaireConfig";
import { saveQuestionnaireConfig } from "@/lib/questionnaireStore";

// Saves the questionnaire's questions. Both admin roles — it's Richard's
// intake form; only Settings and the site builder are agency-only. Strictly validated, then normalized (built-in rules re-applied)
// before storing — the public form renders whatever is saved here.
export async function PUT(req: NextRequest) {
  if (!isAuthorizedAdminRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const parsed = questionnaireConfigSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return NextResponse.json(
      { error: issue ? `${issue.path.join(" › ")}: ${issue.message}` : "invalid questionnaire" },
      { status: 400 },
    );
  }
  const customCount = parsed.data.questions.filter((q) => !q.builtIn).length;
  if (customCount > LIMITS.customQuestions) {
    return NextResponse.json({ error: `At most ${LIMITS.customQuestions} custom questions.` }, { status: 400 });
  }
  const badChoice = parsed.data.questions.find((q) => q.type === "choice" && !q.builtIn && (q.options?.length ?? 0) < 2);
  if (badChoice) {
    return NextResponse.json({ error: `"${badChoice.label}" needs at least two options.` }, { status: 400 });
  }
  await saveQuestionnaireConfig(normalizeConfig(parsed.data));
  return NextResponse.json({ ok: true });
}
