"use client";

import { useState } from "react";
import TurnstileWidget from "@/components/TurnstileWidget";
import { track } from "@/lib/track";
import { LIMITS, type QuestionDef, type QuestionnaireConfig } from "@/lib/questionnaireConfig";

export interface EditContext {
  token: string;
  clientName: string;
  clientEmail: string;
  answers: Record<string, string>;
}

export default function QuestionnaireForm({
  config,
  prefillEmail,
  bookingId,
  edit,
  editLinkInvalid,
}: {
  config: QuestionnaireConfig;
  prefillEmail: string;
  bookingId?: number;
  edit: EditContext | null;
  editLinkInvalid: boolean;
}) {
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "submitting" | "success">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [editToken, setEditToken] = useState<string | null>(null);

  const questions = config.questions.filter((q) => !q.hidden);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!turnstileToken) {
      setErrorMessage("Please complete the verification challenge.");
      return;
    }
    setStatus("submitting");
    setErrorMessage(null);
    setFieldErrors({});

    const form = new FormData(e.currentTarget);
    const answers = Object.fromEntries(questions.map((q) => [q.id, String(form.get(`q:${q.id}`) ?? "")]));
    try {
      const res = await fetch("/api/questionnaire", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientEmail: edit?.clientEmail ?? String(form.get("clientEmail")),
          clientName: String(form.get("clientName")),
          bookingId,
          answers,
          waiverAccepted: form.get("waiverAccepted") === "on",
          consentAccepted: form.get("consentAccepted") === "on",
          turnstileToken,
          editToken: edit?.token,
        }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setFieldErrors(body?.fieldErrors ?? {});
        setErrorMessage(body?.error ?? "Something went wrong. Please try again.");
        setStatus("idle");
        return;
      }
      if (!edit) track("questionnaire_submitted");
      setEditToken(body?.editToken ?? null);
      setStatus("success");
    } catch {
      setErrorMessage("Something went wrong. Please try again.");
      setStatus("idle");
    }
  }

  if (status === "success") {
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center">
        <h1 className="font-display text-3xl font-extrabold text-text-primary">
          {edit ? "Updated — thank you." : "Got it — thank you."}
        </h1>
        <p className="mt-4 font-body text-text-secondary">
          I&rsquo;ve got everything I need before we meet. See you soon.
        </p>
        {editToken && (
          <p className="mt-8 font-body text-sm text-text-muted">
            Need to change something later?{" "}
            <a
              href={`/questionnaire?edit=${encodeURIComponent(editToken)}`}
              className="text-text-primary underline underline-offset-4"
            >
              Edit your answers
            </a>{" "}
            — bookmark that link; it works for 90 days.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl px-6 py-16 sm:py-24">
      <h1 className="font-display text-3xl font-extrabold text-text-primary sm:text-4xl">
        {edit ? "Update your answers" : config.title}
      </h1>
      <p className="mt-3 font-body text-text-secondary">
        {edit ? "Change anything that's different now — your earlier answers are kept on file." : config.intro}
      </p>
      {editLinkInvalid && (
        <p className="mt-4 border border-text-muted/30 p-4 font-body text-sm text-text-secondary">
          That edit link has expired or isn&rsquo;t valid any more — you can fill the questionnaire out fresh below.
        </p>
      )}

      <form onSubmit={handleSubmit} className="mt-10 flex flex-col gap-6">
        <Field label="Your name" htmlFor="clientName">
          <input id="clientName" name="clientName" required maxLength={200} defaultValue={edit?.clientName} className="input" type="text" />
        </Field>

        <Field label="Your email" htmlFor="clientEmail" help={edit ? "Can't be changed on an existing questionnaire." : undefined}>
          <input
            id="clientEmail"
            name="clientEmail"
            required
            defaultValue={edit?.clientEmail ?? prefillEmail}
            readOnly={!!edit}
            className="input read-only:opacity-70"
            type="email"
          />
        </Field>

        {questions.map((q) => (
          <QuestionField key={q.id} q={q} defaultValue={edit?.answers[q.id] ?? ""} error={fieldErrors[q.id]} />
        ))}

        <label className="flex items-start gap-3 font-body text-sm text-text-secondary">
          <input type="checkbox" name="waiverAccepted" required className="mt-1" />
          <span>
            {/* Interim wording: points at Terms sections that exist until a dedicated waiver / PAR-Q gets
                insurer/counsel sign-off (Cross-Cutting Requirements, prompt.md). */}
            I have read and agree to the{" "}
            <a href="/terms-of-service#health-screening" target="_blank" className="text-text-primary underline underline-offset-4">
              health screening
            </a>{" "}
            and{" "}
            <a href="/terms-of-service#assumption-of-risk" target="_blank" className="text-text-primary underline underline-offset-4">
              assumption of risk
            </a>{" "}
            terms, confirm my answers above are accurate, and understand that exercise carries a risk of injury.
          </span>
        </label>

        <label className="flex items-start gap-3 font-body text-sm text-text-secondary">
          <input type="checkbox" name="consentAccepted" required className="mt-1" />
          <span>I consent to this information being stored for the duration of our working relationship plus 24 months.</span>
        </label>

        <TurnstileWidget onVerify={setTurnstileToken} />

        {errorMessage && <p className="font-body text-sm text-red-400">{errorMessage}</p>}

        <button
          type="submit"
          disabled={status === "submitting"}
          className="inline-flex items-center justify-center rounded-sm bg-accent px-8 py-4 font-display text-base font-bold text-accent-text transition-transform hover:scale-[1.02] disabled:opacity-60"
        >
          {status === "submitting" ? "Submitting…" : edit ? "Save changes" : "Submit"}
        </button>
      </form>
    </div>
  );
}

function QuestionField({ q, defaultValue, error }: { q: QuestionDef; defaultValue: string; error?: string }) {
  const id = `q-${q.id}`;
  const name = `q:${q.id}`;
  const common = { id, name, required: q.required, defaultValue, "aria-invalid": !!error, className: "input" };
  return (
    <Field label={q.label + (q.required ? "" : " (optional)")} htmlFor={id} help={error ?? q.help} isError={!!error}>
      {q.type === "long" && <textarea {...common} rows={3} maxLength={LIMITS.answer.long} />}
      {q.type === "short" && <input {...common} type="text" maxLength={LIMITS.answer.short} />}
      {q.type === "choice" && (
        <select {...common}>
          <option value="">Choose one…</option>
          {q.options?.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

function Field({
  label,
  htmlFor,
  help,
  isError,
  children,
}: {
  label: string;
  htmlFor: string;
  help?: string;
  isError?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 font-body text-sm text-text-secondary">
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {help && <p className={`text-xs ${isError ? "text-red-400" : "text-text-muted"}`}>{help}</p>}
    </div>
  );
}
