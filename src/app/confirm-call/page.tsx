"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { track } from "@/lib/track";
import QuestionnaireCta from "@/components/QuestionnaireCta";

interface Preview {
  name: string;
  slot: string;
  stillOpen: boolean;
}

function ConfirmCallInner() {
  const params = useSearchParams();
  const token = params.get("token") ?? "";

  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "confirming" | "confirmed">("idle");
  const [questionnairePath, setQuestionnairePath] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    fetch(`/api/booking/confirm-call?token=${encodeURIComponent(token)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          setError(data.error ?? "This link is invalid or has expired.");
          return;
        }
        setPreview(data);
      })
      .catch(() => setError("Something went wrong loading this link."));
  }, [token]);

  if (!token) {
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center">
        <p className="font-body text-text-secondary">
          This link is missing its booking details.
        </p>
      </div>
    );
  }

  async function confirm() {
    setStatus("confirming");
    setError(null);
    try {
      const res = await fetch("/api/booking/confirm-call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Something went wrong.");
        setStatus("idle");
        return;
      }
      track("booking_completed");
      setQuestionnairePath(typeof data.questionnairePath === "string" ? data.questionnairePath : null);
      setStatus("confirmed");
    } catch {
      setError("Something went wrong. Please try again.");
      setStatus("idle");
    }
  }

  if (error) {
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center">
        <p className="font-body text-text-secondary">{error}</p>
      </div>
    );
  }

  if (status === "confirmed") {
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center">
        <h1 className="font-display text-3xl font-extrabold text-text-primary">
          You&rsquo;re booked.
        </h1>
        <p className="mt-4 font-body text-text-secondary">
          A confirmation email is on its way.
        </p>
        {questionnairePath && <QuestionnaireCta href={questionnairePath} />}
      </div>
    );
  }

  if (!preview) {
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center">
        <p className="font-body text-text-muted">Loading…</p>
      </div>
    );
  }

  if (!preview.stillOpen) {
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center">
        <p className="font-body text-text-secondary">
          That time was just taken. Reply to the email we sent and we&rsquo;ll
          find another.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl px-6 py-24 text-center">
      <h1 className="font-display text-3xl font-extrabold text-text-primary sm:text-4xl">
        Confirm your call
      </h1>
      <p className="mt-4 font-body text-text-secondary">
        {new Date(preview.slot).toLocaleString("en-US", {
          weekday: "long",
          month: "long",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
          timeZoneName: "short",
        })}
      </p>
      <button
        onClick={confirm}
        disabled={status === "confirming"}
        className="mt-8 inline-flex items-center justify-center rounded-sm bg-accent px-8 py-4 font-display text-base font-bold text-accent-text transition-transform hover:scale-[1.02] disabled:opacity-60"
      >
        {status === "confirming" ? "Booking…" : "Confirm this time"}
      </button>
    </div>
  );
}

export default function ConfirmCallPage() {
  return (
    <Suspense fallback={null}>
      <ConfirmCallInner />
    </Suspense>
  );
}
