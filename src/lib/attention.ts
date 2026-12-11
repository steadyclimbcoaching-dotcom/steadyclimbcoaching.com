import { and, desc, eq, isNull, lt, ne, notExists, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { bookings, checkoutSessions, notificationFailures } from "@/lib/db/schema";
import { BOOKING_TIMEZONE } from "@/lib/bookingConfig";
import { formatMoney } from "@/lib/adminMetricsMath";

/**
 * What needs Richard's attention, for the bell in the admin header. Each
 * item goes away by itself once it's dealt with (acknowledged, refunded,
 * marked paid), so the count is always "still to do".
 */

export type AttentionKind = "email_failed" | "refund_owed" | "unpaid";

export interface AttentionItem {
  kind: AttentionKind;
  key: string;
  title: string;
  detail: string;
  href: string;
  at: Date;
}

const CONTEXT_LABEL: Record<string, string> = {
  booking_confirmation: "booking confirmation",
  manual_booking_confirmation: "booking confirmation",
  checkout_confirmation: "payment confirmation",
  discovery_call_confirmation: "strategy call confirmation",
  booking_cancellation: "cancellation email",
  call_follow_up: "follow-up email after the call",
  call_request_shortlist: "strategy call request",
};

const day = (d: Date) => d.toLocaleDateString("en-US", { timeZone: BOOKING_TIMEZONE, month: "short", day: "numeric" });
const clientHref = (email: string) => `/admin/clients/${encodeURIComponent(email.toLowerCase())}`;

export async function getAttentionItems(now = new Date()): Promise<AttentionItem[]> {
  const [failures, owed, unpaid] = await Promise.all([
    db
      .select()
      .from(notificationFailures)
      // A payment for a cancelled booking is listed below as a refund to
      // make, which clears itself once refunded.
      .where(and(isNull(notificationFailures.acknowledgedAt), ne(notificationFailures.context, "paid_after_cancel")))
      .orderBy(desc(notificationFailures.createdAt))
      .limit(25),
    db
      .select({
        bookingId: bookings.id,
        clientName: bookings.clientName,
        clientEmail: bookings.clientEmail,
        scheduledStart: bookings.scheduledStart,
        amountCents: checkoutSessions.amountCents,
        currency: checkoutSessions.currency,
        paidAt: checkoutSessions.completedAt,
      })
      .from(bookings)
      .innerJoin(
        checkoutSessions,
        and(
          eq(checkoutSessions.bookingId, bookings.id),
          eq(checkoutSessions.status, "completed"),
          isNull(checkoutSessions.refundedAt),
          // Cash and the like can't be refunded from here.
          ne(checkoutSessions.kind, "offsite"),
        ),
      )
      .where(eq(bookings.status, "cancelled"))
      .orderBy(desc(checkoutSessions.completedAt))
      .limit(25),
    db
      .select()
      .from(bookings)
      .where(
        and(
          eq(bookings.status, "confirmed"),
          eq(bookings.manualPayment, "unpaid"),
          lt(bookings.scheduledEnd, now),
          notExists(
            db
              .select({ one: sql`1` })
              .from(checkoutSessions)
              .where(and(eq(checkoutSessions.bookingId, bookings.id), eq(checkoutSessions.status, "completed"))),
          ),
        ),
      )
      .orderBy(desc(bookings.scheduledStart))
      .limit(25),
  ]);

  const items: AttentionItem[] = [
    ...failures.map((f) => ({
      kind: "email_failed" as const,
      key: `f${f.id}`,
      title: `The ${CONTEXT_LABEL[f.context] ?? "email"} didn't send`,
      detail: `To ${f.recipientEmail}. Contact them directly.`,
      href: "/admin#failed-notifications",
      at: f.createdAt,
    })),
    ...owed.map((o) => ({
      kind: "refund_owed" as const,
      key: `r${o.bookingId}`,
      title: `Refund ${o.clientName}${o.amountCents != null ? ` ${formatMoney(o.amountCents, o.currency ?? "usd")}` : ""}`,
      detail: `Paid for the ${day(o.scheduledStart)} session, which is cancelled.`,
      href: `/admin/bookings?when=any&status=cancelled&q=${encodeURIComponent(o.clientEmail)}`,
      at: o.paidAt ?? o.scheduledStart,
    })),
    ...unpaid.map((b) => ({
      kind: "unpaid" as const,
      key: `u${b.id}`,
      title: `${b.clientName} hasn't paid yet`,
      detail: `For the ${day(b.scheduledStart)} session. Mark it paid once the money's in.`,
      href: clientHref(b.clientEmail),
      at: b.scheduledEnd,
    })),
  ];
  return items.sort((a, b) => b.at.getTime() - a.at.getTime());
}
