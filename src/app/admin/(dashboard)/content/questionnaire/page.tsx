import Link from "next/link";
import { redirect } from "next/navigation";
import PageHeading from "@/components/admin/PageHeading";
import QuestionnaireEditor from "@/components/admin/QuestionnaireEditor";
import { getCurrentAdminRole } from "@/lib/adminAuth";
import { getQuestionnaireConfig } from "@/lib/questionnaireStore";

export const dynamic = "force-dynamic";

export default async function QuestionnaireConfigPage() {
  // Content editing is agency-only.
  if ((await getCurrentAdminRole()) !== "agency") redirect("/admin");
  const config = await getQuestionnaireConfig();

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 p-4 md:p-6">
      <PageHeading
        title="Pre-session questionnaire"
        description="The questions clients answer before their first session. Changes apply to new submissions; past answers keep the wording they were given."
      >
        <Link href="/questionnaire" target="_blank" className="text-sm text-primary underline underline-offset-4">
          View form ↗
        </Link>
      </PageHeading>
      <QuestionnaireEditor initial={config} />
    </div>
  );
}
