import { BOOKING_TIMEZONE } from "@/lib/bookingConfig";
import type { QuestionnaireConfig } from "@/lib/questionnaireConfig";
import type { QuestionnaireRow } from "@/lib/questionnaireStore";

const fmt = (d: Date) =>
  d.toLocaleString("en-US", { timeZone: BOOKING_TIMEZONE, month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

// One submitted version, read-only. Built-in answers are labelled with the
// current wording; custom answers with the wording the client actually saw.
export function QuestionnaireAnswers({ row, config }: { row: QuestionnaireRow; config: QuestionnaireConfig }) {
  const label = (key: string, fallback: string) => config.questions.find((q) => q.id === key)?.label ?? fallback;
  const items: { label: string; value: string | null }[] = [
    { label: label("goals", "Goals"), value: row.goals },
    { label: label("activityLevel", "Activity level"), value: row.activityLevel },
    { label: label("injuriesLimitations", "Injuries / limitations"), value: row.injuriesLimitations },
    { label: label("availability", "Availability"), value: row.availability },
    ...(row.customAnswers ?? []).map((c) => ({ label: c.label, value: c.answer })),
  ];
  return (
    <dl className="grid gap-3 text-sm sm:grid-cols-2">
      {items.map((it, i) => (
        <div key={i}>
          <dt className="text-xs text-muted-foreground">{it.label}</dt>
          <dd className="mt-0.5 break-words whitespace-pre-line">{it.value || <span className="text-muted-foreground">—</span>}</dd>
        </div>
      ))}
    </dl>
  );
}

// Earlier versions of an edited questionnaire, collapsed by default.
export function EarlierVersions({ versions, config }: { versions: QuestionnaireRow[]; config: QuestionnaireConfig }) {
  if (versions.length === 0) return null;
  return (
    <details className="mt-4 rounded-lg border px-4 py-3 text-sm">
      <summary className="cursor-pointer text-muted-foreground">
        {versions.length} earlier version{versions.length === 1 ? "" : "s"} (client edits are never overwritten)
      </summary>
      <div className="mt-3 flex flex-col gap-5">
        {versions.map((v) => (
          <div key={v.id}>
            <p className="mb-2 text-xs text-muted-foreground">Submitted {fmt(v.createdAt)}</p>
            <QuestionnaireAnswers row={v} config={config} />
          </div>
        ))}
      </div>
    </details>
  );
}

export { fmt as formatQuestionnaireDate };
