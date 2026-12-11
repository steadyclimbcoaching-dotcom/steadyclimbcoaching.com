import { BOOKING_TIMEZONE } from "@/lib/bookingConfig";
import { LEGAL } from "@/lib/legal";
import { BRAND } from "@/lib/brand";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

// Client names come straight from a public form — escape before they go
// into email HTML.
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

const firstNameOf = (clientName: string) => escapeHtml(clientName.trim().split(/\s+/)[0] || "there");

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

// In-person bookings used to be told a video link was on its way.
function meetingLine(joinUrl: string | null, meetingFormat: string | null | undefined): string {
  if (joinUrl) return `<p><a href="${joinUrl}">Join the call</a></p>`;
  if (meetingFormat === "in_person") {
    return `<p>We&rsquo;ll meet in person — I&rsquo;ll confirm where with you before we meet.</p>`;
  }
  return `<p>I&rsquo;ll email you a video link before we meet — if you don&rsquo;t see it, reply to this email.</p>`;
}

export function bookingConfirmationEmailHtml(opts: {
  clientName: string;
  start: Date;
  label: string;
  joinUrl: string | null;
  meetingFormat?: string | null;
  questionnaireUrl?: string;
  /** Paid sessions: the cancellation policy from the Terms. */
  cancellationPolicy?: boolean;
}): string {
  const firstName = firstNameOf(opts.clientName);
  const label = escapeHtml(opts.label);
  const when = formatWhen(opts.start);

  return `
    <p>Hi ${firstName},</p>
    <p>You&rsquo;re booked for your <strong>${label}</strong> on <strong>${when}</strong>.</p>
    ${meetingLine(opts.joinUrl, opts.meetingFormat)}
    ${
      opts.questionnaireUrl
        ? `<p>Before we meet, I&rsquo;d love to know a bit more about you and your goals — it only takes a couple minutes, and it means our time together is built around you from the start.</p>
           <p><a href="${opts.questionnaireUrl}">Fill out your pre-session questionnaire</a></p>`
        : ""
    }
    ${
      opts.cancellationPolicy
        ? `<p>Need to cancel or reschedule? Just reply to this email at least ${LEGAL.cancellationNotice} before we meet and it&rsquo;s free. With less notice, or if the session is missed, it&rsquo;s charged in full.</p>`
        : ""
    }
    <p>Talk soon,<br />${BRAND.founder}<br />${BRAND.name}</p>
  `;
}

// Relative form for links on the site itself; absolute form for emails and
// for links Richard copies from the admin to send by text/email.
export function questionnairePathFor(clientEmail: string, bookingId: number): string {
  return `/questionnaire?email=${encodeURIComponent(clientEmail)}&booking=${bookingId}`;
}

export function questionnaireUrlFor(clientEmail: string, bookingId: number): string {
  return `${SITE_URL}${questionnairePathFor(clientEmail, bookingId)}`;
}

// Discovery-call flow (api/booking/request-call): no on-site time picker for
// this session type — the client submits name+email, we email a shortlist
// of open times as one-click confirm links (api/booking/confirm-call).
export function callRequestEmailHtml(opts: {
  clientName: string;
  links: { slot: string; url: string }[];
}): string {
  const firstName = firstNameOf(opts.clientName);
  const items = opts.links
    .map(({ slot, url }) => `<p><a href="${url}">${formatWhen(new Date(slot))}</a></p>`)
    .join("");

  return `
    <p>Hi ${firstName},</p>
    <p>Thanks for reaching out — here are a few times that are open for a free 15-min strategy call. Click whichever works to lock it in:</p>
    ${items}
    <p>If none of these work, just reply to this email and we&rsquo;ll find another time.</p>
    <p>Talk soon,<br />${BRAND.founder}<br />${BRAND.name}</p>
  `;
}

// Sent once, a couple of hours after a free strategy call ends, to anyone
// who hasn't booked a paid session yet (api/cron/call-follow-ups). Bridges
// the homepage's "free call → custom plan → start training" promise, which
// nothing on the site carried past the call before.
export function callFollowUpEmailHtml(opts: {
  clientName: string;
  bookUrl: string;
  questionnaireUrl?: string;
  /** Paid sessions: the cancellation policy from the Terms. */
  cancellationPolicy?: boolean;
}): string {
  const firstName = firstNameOf(opts.clientName);
  return `
    <p>Hi ${firstName},</p>
    <p>Thanks for taking the time to talk — it was good to hear where you&rsquo;re at and where you want to get to.</p>
    <p>The next step is your first session. That&rsquo;s where we turn what we talked about into a plan built around your body, starting from wherever you are right now.</p>
    <p><a href="${opts.bookUrl}">Book your first session</a></p>
    ${
      opts.questionnaireUrl
        ? `<p>If you haven&rsquo;t already, the short pre-session questionnaire means your first session is built around you from the first minute:</p>
           <p><a href="${opts.questionnaireUrl}">Fill out your pre-session questionnaire</a></p>`
        : ""
    }
    <p>Any questions in the meantime, just reply to this email.</p>
    <p>Talk soon,<br />${BRAND.founder}<br />${BRAND.name}</p>
  `;
}

export const BOOK_SESSION_URL = `${SITE_URL}/#book-session`;

// Sent when Richard cancels a booking from the admin (and chooses to tell
// the client). The refund line only appears when a refund actually went
// through, so the email never promises money that hasn't moved.
export function cancellationEmailHtml(opts: {
  clientName: string;
  start: Date;
  label: string;
  refund?: { amountCents: number; currency: string };
}): string {
  const firstName = firstNameOf(opts.clientName);
  const label = escapeHtml(opts.label);
  const when = formatWhen(opts.start);
  const refundLine = opts.refund
    ? `<p>I&rsquo;ve refunded your payment of ${escapeHtml(formatAmount(opts.refund.amountCents, opts.refund.currency))}. It usually shows on your statement within 5&ndash;10 business days.</p>`
    : "";
  return `
    <p>Hi ${firstName},</p>
    <p>Your <strong>${label}</strong> on <strong>${when}</strong> has been cancelled.</p>
    ${refundLine}
    <p>If you&rsquo;d like to pick another time, you can book here: <a href="${SITE_URL}/#book">${SITE_URL.replace(/^https?:\/\//, "")}/#book</a>. Or just reply to this email.</p>
    <p>Talk soon,<br />${BRAND.founder}<br />${BRAND.name}</p>
  `;
}

function formatAmount(cents: number, currency: string): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase() }).format(cents / 100);
}

// Internal heads-up to the business inbox for every new booking and every
// cancellation. Plain and scannable: who, what, when, and a link to the admin.
export function ownerBookingNoticeHtml(opts: {
  event: "booked" | "cancelled";
  clientName: string;
  clientEmail: string;
  label: string;
  start: Date;
  meetingFormat?: string | null;
  note?: string;
}): string {
  const format =
    opts.meetingFormat === "in_person" ? "In person" : opts.meetingFormat ? "Video call" : null;
  return `
    <p><strong>${opts.event === "booked" ? "New booking" : "Booking cancelled"}</strong></p>
    <p>
      ${escapeHtml(opts.label)}<br />
      ${formatWhen(opts.start)}<br />
      ${escapeHtml(opts.clientName)} &lt;${escapeHtml(opts.clientEmail)}&gt;
      ${format ? `<br />${format}` : ""}
    </p>
    ${opts.note ? `<p>${escapeHtml(opts.note)}</p>` : ""}
    <p><a href="${SITE_URL}/admin/bookings">Open bookings in the admin</a></p>
  `;
}
