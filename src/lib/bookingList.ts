import { and, asc, count, desc, eq, gte, ilike, lt, or, type SQL } from "drizzle-orm";
import { db } from "@/lib/db";
import { bookings, checkoutSessions } from "@/lib/db/schema";
import { likePattern } from "@/lib/adminQuery";
import { csvDate, csvDollars, csvTime, toCsv } from "@/lib/csv";
import { BRAND } from "@/lib/brand";

/** The Bookings list's filters, shared by the page and its CSV export. */

export const STATUSES = ["confirmed", "pending_payment", "cancelled", "expired"];
export const TYPES = ["training_session", "discovery_call"];

export interface BookingFilters {
  q?: string;
  status?: string;
  type?: string;
  when: "upcoming" | "past" | "any";
}

export function parseBookingFilters(sp: { q?: string; status?: string; type?: string; when?: string }): BookingFilters {
  return {
    q: sp.q?.trim() || undefined,
    status: sp.status && STATUSES.includes(sp.status) ? sp.status : undefined,
    type: sp.type && TYPES.includes(sp.type) ? sp.type : undefined,
    when: sp.when === "past" ? "past" : sp.when === "any" ? "any" : "upcoming",
  };
}

export type BookingListRow = {
  b: typeof bookings.$inferSelect;
  amountCents: number | null;
  currency: string | null;
  refundedAt: Date | null;
  refundedCents: number | null;
  paymentKind: string | null;
};

export async function listBookings(f: BookingFilters, now: Date, page = 1, pageSize = 20) {
  const conditions: SQL[] = [];
  if (f.q) {
    const p = likePattern(f.q);
    conditions.push(or(ilike(bookings.clientName, p), ilike(bookings.clientEmail, p))!);
  }
  if (f.status) conditions.push(eq(bookings.status, f.status));
  if (f.type) conditions.push(eq(bookings.sessionType, f.type));
  if (f.when === "upcoming") conditions.push(gte(bookings.scheduledStart, now));
  if (f.when === "past") conditions.push(lt(bookings.scheduledStart, now));
  const where = conditions.length ? and(...conditions) : undefined;

  const [rows, [{ total }]] = await Promise.all([
    db
      .select({
        b: bookings,
        amountCents: checkoutSessions.amountCents,
        currency: checkoutSessions.currency,
        refundedAt: checkoutSessions.refundedAt,
        refundedCents: checkoutSessions.refundedCents,
        paymentKind: checkoutSessions.kind,
      })
      .from(bookings)
      .leftJoin(
        checkoutSessions,
        and(eq(checkoutSessions.bookingId, bookings.id), eq(checkoutSessions.status, "completed")),
      )
      .where(where)
      // Upcoming reads soonest-first; history reads most-recent-first.
      .orderBy(f.when === "upcoming" ? asc(bookings.scheduledStart) : desc(bookings.scheduledStart), desc(bookings.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ total: count() }).from(bookings).where(where),
  ]);
  return { rows: rows as BookingListRow[], total };
}

const SESSION: Record<string, string> = { training_session: "Training session", discovery_call: "Strategy call" };
const STATUS: Record<string, string> = {
  confirmed: "Confirmed",
  pending_payment: "Awaiting payment",
  cancelled: "Cancelled",
  expired: "Expired",
};

function paidLabel(r: BookingListRow): string {
  if (r.refundedAt) return "Refunded";
  if (r.amountCents != null) return r.paymentKind === "offsite" ? "Paid off-site" : "Paid by card";
  if (r.b.sessionType === "discovery_call") return "Free";
  return r.b.manualPayment === "unpaid" ? "Not paid yet" : "";
}

export function bookingsCsv(rows: BookingListRow[]): string {
  return toCsv(
    [
      "Booking #",
      "Date",
      "Start",
      "End",
      "Session",
      "Client",
      "Email",
      "Status",
      "Payment",
      "Amount",
      "Refunded",
      "Currency",
      "Added by",
      "Booked on",
      "Cancelled on",
    ],
    rows.map((r) => [
      r.b.id,
      csvDate(r.b.scheduledStart),
      csvTime(r.b.scheduledStart),
      csvTime(r.b.scheduledEnd),
      SESSION[r.b.sessionType] ?? r.b.sessionType,
      r.b.clientName,
      r.b.clientEmail,
      STATUS[r.b.status] ?? r.b.status,
      paidLabel(r),
      csvDollars(r.amountCents),
      csvDollars(r.refundedCents),
      r.currency?.toUpperCase() ?? "",
      r.b.source === "admin" ? BRAND.ownerFirstName : "Client (website)",
      csvDate(r.b.createdAt),
      csvDate(r.b.cancelledAt),
    ]),
  );
}
