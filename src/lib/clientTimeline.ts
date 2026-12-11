import { formatMoney } from "@/lib/adminMetricsMath";

/**
 * One client's history as dated events, built only from what the database
 * already stores. Some things aren't timestamped (when a booking was
 * cancelled), so those show as a note on the booking event instead.
 */

export type TimelineKind = "booked" | "added" | "cancelled" | "paid" | "refunded" | "session" | "questionnaire" | "waiver" | "note" | "follow_up";

export interface TimelineEvent {
  at: Date;
  kind: TimelineKind;
  title: string;
  detail?: string;
}

export interface TimelineBooking {
  id: number;
  sessionType: string;
  status: string;
  source: string;
  scheduledStart: Date;
  scheduledEnd: Date;
  createdAt: Date;
  followUpSentAt: Date | null;
  cancelledAt: Date | null;
  payment: {
    amountCents: number | null;
    currency: string | null;
    kind: string | null;
    completedAt: Date | null;
    refundedCents: number | null;
    refundedAt: Date | null;
  } | null;
}

export interface TimelineQuestionnaire {
  id: number;
  rootId: number;
  createdAt: Date;
  waiverSignedAt: Date | null;
}

export interface TimelineNote {
  id: number;
  body: string;
  authorRole: string;
  createdAt: Date;
}

const LABEL: Record<string, string> = { training_session: "training session", discovery_call: "strategy call" };
const label = (type: string) => LABEL[type] ?? "session";

function snippet(text: string, max = 90) {
  const one = text.replace(/\s+/g, " ").trim();
  return one.length > max ? `${one.slice(0, max - 1).trimEnd()}…` : one;
}

export function buildClientTimeline(
  input: {
    bookings: TimelineBooking[];
    questionnaires: TimelineQuestionnaire[];
    notes: TimelineNote[];
  },
  opts: { now: Date; formatWhen: (d: Date) => string },
): TimelineEvent[] {
  const events: TimelineEvent[] = [];

  for (const b of input.bookings) {
    const when = opts.formatWhen(b.scheduledStart);
    // Cancellations before cancelled_at existed have no date: note them on
    // the booking instead.
    const outcome =
      b.status === "cancelled" && !b.cancelledAt
        ? " · later cancelled"
        : b.status === "expired"
          ? " · checkout never finished"
          : "";
    events.push({
      at: b.createdAt,
      kind: b.source === "admin" ? "added" : "booked",
      title: b.source === "admin" ? `You added a ${label(b.sessionType)}` : `Booked a ${label(b.sessionType)}`,
      detail: `For ${when}${outcome}`,
    });

    if (b.status === "cancelled" && b.cancelledAt) {
      events.push({
        at: b.cancelledAt,
        kind: "cancelled",
        title: `Cancelled the ${label(b.sessionType)}`,
        detail: `That was for ${when}`,
      });
    }

    const p = b.payment;
    if (p?.completedAt && p.amountCents != null) {
      events.push({
        at: p.completedAt,
        kind: "paid",
        title: `Paid ${formatMoney(p.amountCents, p.currency ?? "usd")}${p.kind === "offsite" ? " outside the site" : ""}`,
        detail: `For the ${label(b.sessionType)} on ${when}`,
      });
    }
    if (p?.refundedAt) {
      events.push({
        at: p.refundedAt,
        kind: "refunded",
        title: `Refunded ${formatMoney(p.refundedCents ?? p.amountCents ?? 0, p.currency ?? "usd")}`,
        detail: `For the ${label(b.sessionType)} on ${when}`,
      });
    }

    if (b.status === "confirmed" && b.scheduledEnd <= opts.now) {
      events.push({ at: b.scheduledEnd, kind: "session", title: `Had a ${label(b.sessionType)}` });
    }
    if (b.followUpSentAt) {
      events.push({ at: b.followUpSentAt, kind: "follow_up", title: "Sent the follow-up email after the call" });
    }
  }

  // Oldest version of each questionnaire first, so the first is "filled in"
  // and the rest are "updated".
  const versions = [...input.questionnaires].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const seenRoots = new Set<number>();
  let waiverShown = false;
  for (const q of versions) {
    events.push({
      at: q.createdAt,
      kind: "questionnaire",
      title: seenRoots.has(q.rootId) ? "Updated their questionnaire answers" : "Filled in the questionnaire",
    });
    seenRoots.add(q.rootId);
    if (q.waiverSignedAt && !waiverShown) {
      events.push({ at: q.waiverSignedAt, kind: "waiver", title: "Signed the waiver" });
      waiverShown = true;
    }
  }

  for (const n of input.notes) {
    events.push({
      at: n.createdAt,
      kind: "note",
      title: n.authorRole === "agency" ? "Layth Labs added a note" : "You added a note",
      detail: snippet(n.body),
    });
  }

  // Newest first; at the same instant, keep a stable, sensible order.
  const order: TimelineKind[] = ["refunded", "cancelled", "paid", "session", "follow_up", "waiver", "questionnaire", "note", "added", "booked"];
  return events.sort((a, b) => b.at.getTime() - a.at.getTime() || order.indexOf(a.kind) - order.indexOf(b.kind));
}
