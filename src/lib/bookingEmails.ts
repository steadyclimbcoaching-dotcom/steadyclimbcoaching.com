import { BOOKING_TIMEZONE } from "@/lib/bookingConfig";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

// Explicit timeZone is required here — this runs server-side, where
// toLocaleString would otherwise use the server process's own timezone
// (typically UTC on Vercel), not the trainer's — every session happens at
// Richard's location, so emails should always show his timezone, not
// wherever the server happens to be.
export function formatWhen(start: Date): string {
  return start.toLocaleString("en-US", {
    timeZone: BOOKING_TIMEZONE,
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
}

export function bookingConfirmationEmailHtml(opts: {
  clientName: string;
  start: Date;
  label: string;
  joinUrl: string | null;
  questionnaireUrl?: string;
}): string {
  const firstName = opts.clientName.split(" ")[0];
  const label = opts.label;
  const when = formatWhen(opts.start);

  return `
    <p>Hi ${firstName},</p>
    <p>You&rsquo;re booked for your <strong>${label}</strong> on <strong>${when}</strong>.</p>
    ${
      opts.joinUrl
        ? `<p><a href="${opts.joinUrl}">Join the call</a></p>`
        : `<p>The video link will follow shortly — if you don&rsquo;t see it before we meet, reply to this email.</p>`
    }
    ${
      opts.questionnaireUrl
        ? `<p>Before we meet, I&rsquo;d love to know a bit more about you and your goals — it only takes a couple minutes, and it means our time together is built around you from the start.</p>
           <p><a href="${opts.questionnaireUrl}">Fill out your pre-session questionnaire</a></p>`
        : ""
    }
    <p>Talk soon,<br />Richard Parkes</p>
  `;
}

export function questionnaireUrlFor(clientEmail: string, bookingId: number): string {
  return `${SITE_URL}/questionnaire?email=${encodeURIComponent(clientEmail)}&booking=${bookingId}`;
}

// Discovery-call flow (api/booking/request-call): no on-site time picker for
// this session type — the client submits name+email, we email a shortlist
// of open times as one-click confirm links (api/booking/confirm-call).
export function callRequestEmailHtml(opts: {
  clientName: string;
  links: { slot: string; url: string }[];
}): string {
  const firstName = opts.clientName.split(" ")[0];
  const items = opts.links
    .map(({ slot, url }) => `<p><a href="${url}">${formatWhen(new Date(slot))}</a></p>`)
    .join("");

  return `
    <p>Hi ${firstName},</p>
    <p>Thanks for reaching out — here are a few times that are open for a free 15-minute strategy call. Click whichever works to lock it in:</p>
    ${items}
    <p>If none of these work, just reply to this email and we&rsquo;ll find another time.</p>
    <p>Talk soon,<br />Richard Parkes</p>
  `;
}
