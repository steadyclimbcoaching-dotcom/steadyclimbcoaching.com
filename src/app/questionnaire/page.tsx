"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import TurnstileWidget from "@/components/TurnstileWidget";
import { track } from "@/lib/track";

function QuestionnaireForm() {
  const params = useSearchParams();
  const prefillEmail = params.get("email") ?? "";
  const bookingIdParam = params.get("booking");
  const bookingId = bookingIdParam ? Number(bookingIdParam) : undefined;

  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [status, setStatus] = useState<
    "idle" | "submitting" | "success" | "error"
  >("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!turnstileToken) {
      setErrorMessage("Please complete the verification challenge.");
      return;
    }

    setStatus("submitting");
    setErrorMessage(null);

    const formData = new FormData(e.currentTarget);
    const payload = {
      clientEmail: String(formData.get("clientEmail")),
      clientName: String(formData.get("clientName")),
      bookingId: Number.isFinite(bookingId) ? bookingId : undefined,
      goals: String(formData.get("goals")),
      activityLevel: String(formData.get("activityLevel")),
      injuriesLimitations: String(formData.get("injuriesLimitations") || ""),
      availability: String(formData.get("availability") || ""),
      waiverAccepted: formData.get("waiverAccepted") === "on",
      consentAccepted: formData.get("consentAccepted") === "on",
      turnstileToken,
    };

    try {
      const res = await fetch("/api/questionnaire", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? "Something went wrong. Please try again.");
      }

      track("questionnaire_submitted");
      setStatus("success");
    } catch (err) {
      setStatus("error");
      setErrorMessage(
        err instanceof Error ? err.message : "Something went wrong.",
      );
    }
  }

  if (status === "success") {
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center">
        <h1 className="font-display text-3xl font-extrabold text-text-primary">
          Got it — thank you.
        </h1>
        <p className="mt-4 font-body text-text-secondary">
          I&rsquo;ve got everything I need before we meet. See you soon.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl px-6 py-16 sm:py-24">
      <h1 className="font-display text-3xl font-extrabold text-text-primary sm:text-4xl">
        Before we meet
      </h1>
      <p className="mt-3 font-body text-text-secondary">
        A couple quick questions so our time together is built around you
        from the start.
      </p>

      <form onSubmit={handleSubmit} className="mt-10 flex flex-col gap-6">
        <Field label="Your name">
          <input
            name="clientName"
            required
            className="input"
            type="text"
          />
        </Field>

        <Field label="Your email">
          <input
            name="clientEmail"
            required
            defaultValue={prefillEmail}
            className="input"
            type="email"
          />
        </Field>

        <Field label="What are you hoping to get out of training?">
          <textarea name="goals" required rows={3} className="input" />
        </Field>

        <Field label="How would you describe your current activity level?">
          <textarea name="activityLevel" required rows={2} className="input" />
        </Field>

        <Field label="Any injuries or physical limitations I should know about?">
          <textarea name="injuriesLimitations" rows={2} className="input" />
        </Field>

        <Field label="What does your availability generally look like?">
          <textarea name="availability" rows={2} className="input" />
        </Field>

        <label className="flex items-start gap-3 font-body text-sm text-text-secondary">
          <input
            type="checkbox"
            name="waiverAccepted"
            required
            className="mt-1"
          />
          <span>
            I have read and accept the liability waiver / PAR-Q.{" "}
            <span className="text-text-muted">
              [PLACEHOLDER — real waiver text pending insurer/counsel sign-off,
              see Cross-Cutting Requirements]
            </span>
          </span>
        </label>

        <label className="flex items-start gap-3 font-body text-sm text-text-secondary">
          <input
            type="checkbox"
            name="consentAccepted"
            required
            className="mt-1"
          />
          <span>
            I consent to this information being stored for the duration of
            our working relationship plus 24 months.
          </span>
        </label>

        <TurnstileWidget onVerify={setTurnstileToken} />

        {errorMessage && (
          <p className="font-body text-sm text-red-400">{errorMessage}</p>
        )}

        <button
          type="submit"
          disabled={status === "submitting"}
          className="inline-flex items-center justify-center rounded-sm bg-accent px-8 py-4 font-display text-base font-bold text-accent-text transition-transform hover:scale-[1.02] disabled:opacity-60"
        >
          {status === "submitting" ? "Submitting…" : "Submit"}
        </button>
      </form>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-2 font-body text-sm text-text-secondary">
      {label}
      {children}
    </label>
  );
}

export default function QuestionnairePage() {
  return (
    <Suspense fallback={null}>
      <QuestionnaireForm />
    </Suspense>
  );
}
