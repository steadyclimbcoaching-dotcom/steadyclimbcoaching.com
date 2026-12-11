import { and, desc, eq, gte, ilike, lt, ne, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/lib/db";
import { bookings, checkoutSessions } from "@/lib/db/schema";
import { BOOKING_TIMEZONE } from "@/lib/bookingConfig";
import { dateStringInTimeZone, zonedTimeToUtc } from "@/lib/timezone";
import { likePattern } from "@/lib/adminQuery";

/**
 * Money in: every completed payment, card (Stripe) or recorded off-site.
 * Income counts in the month it was paid, less any refund, the same as the
 * dashboard's Revenue. Shared by the Payments page and its CSV export so the
 * two always agree.
 */

export const PERIODS = [
  { value: "this_month", label: "This month" },
  { value: "last_month", label: "Last month" },
  { value: "this_year", label: "This year" },
  { value: "last_year", label: "Last year" },
] as const;
export type Period = (typeof PERIODS)[number]["value"] | "all";

export const METHODS = [
  { value: "card", label: "Card" },
  { value: "offsite", label: "Paid off-site" },
] as const;
export type Method = (typeof METHODS)[number]["value"] | "all";

export interface PaymentFilters {
  q?: string;
  method: Method;
  period: Period;
}

export function parsePaymentFilters(sp: { q?: string; method?: string; period?: string }): PaymentFilters {
  return {
    q: sp.q?.trim() || undefined,
    method: METHODS.some((m) => m.value === sp.method) ? (sp.method as Method) : "all",
    period: PERIODS.some((p) => p.value === sp.period) ? (sp.period as Period) : "all",
  };
}

/** "YYYY-MM" → the first instant of that month in Richard's time zone. */
export function monthStart(month: string): Date {
  return zonedTimeToUtc(`${month}-01`, 0, BOOKING_TIMEZONE);
}

export function shiftMonth(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

export function periodBounds(period: Period, now: Date): { start: Date; end: Date } | null {
  const month = dateStringInTimeZone(now, BOOKING_TIMEZONE).slice(0, 7);
  const year = Number(month.slice(0, 4));
  switch (period) {
    case "this_month":
      return { start: monthStart(month), end: monthStart(shiftMonth(month, 1)) };
    case "last_month":
      return { start: monthStart(shiftMonth(month, -1)), end: monthStart(month) };
    case "this_year":
      return { start: monthStart(`${year}-01`), end: monthStart(`${year + 1}-01`) };
    case "last_year":
      return { start: monthStart(`${year - 1}-01`), end: monthStart(`${year}-01`) };
    default:
      return null;
  }
}

function whereFor(f: PaymentFilters, now: Date): SQL {
  const conditions: SQL[] = [eq(checkoutSessions.status, "completed")];
  if (f.method === "offsite") conditions.push(eq(checkoutSessions.kind, "offsite"));
  if (f.method === "card") conditions.push(ne(checkoutSessions.kind, "offsite"));
  const bounds = periodBounds(f.period, now);
  if (bounds) {
    conditions.push(gte(checkoutSessions.completedAt, bounds.start), lt(checkoutSessions.completedAt, bounds.end));
  }
  if (f.q) {
    const p = likePattern(f.q);
    conditions.push(or(ilike(checkoutSessions.clientEmail, p), ilike(bookings.clientName, p))!);
  }
  return and(...conditions)!;
}

export interface PaymentRow {
  id: number;
  paidAt: Date | null;
  method: "card" | "offsite";
  amountCents: number | null;
  currency: string;
  refundedCents: number | null;
  refundedAt: Date | null;
  clientEmail: string;
  clientName: string | null;
  bookingId: number | null;
  sessionType: string | null;
  sessionStart: Date | null;
  stripeId: string | null;
}

export async function listPayments(
  f: PaymentFilters,
  now: Date,
  page?: { limit: number; offset: number },
): Promise<{ rows: PaymentRow[]; total: number; netCents: number }> {
  const where = whereFor(f, now);
  const base = db
    .select({
      id: checkoutSessions.id,
      paidAt: checkoutSessions.completedAt,
      kind: checkoutSessions.kind,
      amountCents: checkoutSessions.amountCents,
      currency: checkoutSessions.currency,
      refundedCents: checkoutSessions.refundedCents,
      refundedAt: checkoutSessions.refundedAt,
      clientEmail: checkoutSessions.clientEmail,
      stripeCheckoutSessionId: checkoutSessions.stripeCheckoutSessionId,
      clientName: bookings.clientName,
      bookingId: bookings.id,
      sessionType: bookings.sessionType,
      sessionStart: bookings.scheduledStart,
    })
    .from(checkoutSessions)
    .leftJoin(bookings, eq(bookings.id, checkoutSessions.bookingId))
    .where(where)
    .orderBy(desc(checkoutSessions.completedAt), desc(checkoutSessions.id));

  const [raw, [totals]] = await Promise.all([
    page ? base.limit(page.limit).offset(page.offset) : base,
    db
      .select({
        total: sql<number>`count(*)`.mapWith(Number),
        net: sql<number>`coalesce(sum(${checkoutSessions.amountCents} - coalesce(${checkoutSessions.refundedCents}, 0)), 0)`.mapWith(
          Number,
        ),
      })
      .from(checkoutSessions)
      .leftJoin(bookings, eq(bookings.id, checkoutSessions.bookingId))
      .where(where),
  ]);

  return {
    total: totals.total,
    netCents: totals.net,
    rows: raw.map((r) => ({
      id: r.id,
      paidAt: r.paidAt,
      method: r.kind === "offsite" ? "offsite" : "card",
      amountCents: r.amountCents,
      currency: r.currency ?? "usd",
      refundedCents: r.refundedCents,
      refundedAt: r.refundedAt,
      clientEmail: r.clientEmail,
      clientName: r.clientName,
      bookingId: r.bookingId,
      sessionType: r.sessionType,
      sessionStart: r.sessionStart,
      // Off-site ids are random placeholders, not worth showing.
      stripeId: r.kind === "offsite" ? null : r.stripeCheckoutSessionId,
    })),
  };
}

export interface MonthIncome {
  month: string; // "YYYY-MM"
  label: string; // "Dec"
  cardCents: number;
  offsiteCents: number;
  refundedCents: number; // refunds made in this month
}

/** The last `count` months, oldest first, including the current one. */
export async function monthlyIncome(now: Date, count = 12): Promise<MonthIncome[]> {
  const current = dateStringInTimeZone(now, BOOKING_TIMEZONE).slice(0, 7);
  const months = Array.from({ length: count }, (_, i) => shiftMonth(current, i - count + 1));
  const start = monthStart(months[0]);
  const tz = BOOKING_TIMEZONE;

  const [paid, refunds] = await Promise.all([
    db.execute(sql`
      select to_char(completed_at at time zone ${tz}, 'YYYY-MM') as month,
             coalesce(sum(amount_cents - coalesce(refunded_cents, 0)) filter (where kind <> 'offsite'), 0) as card,
             coalesce(sum(amount_cents - coalesce(refunded_cents, 0)) filter (where kind = 'offsite'), 0) as offsite
      from checkout_sessions
      where status = 'completed' and completed_at >= ${start.toISOString()}::timestamptz
      group by 1`),
    db.execute(sql`
      select to_char(refunded_at at time zone ${tz}, 'YYYY-MM') as month, coalesce(sum(refunded_cents), 0) as refunded
      from checkout_sessions
      where refunded_at >= ${start.toISOString()}::timestamptz
      group by 1`),
  ]);

  const byMonth = new Map(months.map((m) => [m, { cardCents: 0, offsiteCents: 0, refundedCents: 0 }]));
  for (const r of paid as unknown as { month: string; card: string; offsite: string }[]) {
    const m = byMonth.get(r.month);
    if (m) {
      m.cardCents = Number(r.card);
      m.offsiteCents = Number(r.offsite);
    }
  }
  for (const r of refunds as unknown as { month: string; refunded: string }[]) {
    const m = byMonth.get(r.month);
    if (m) m.refundedCents = Number(r.refunded);
  }
  return months.map((month) => ({
    month,
    label: new Date(`${month}-15T12:00:00Z`).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }),
    ...byMonth.get(month)!,
  }));
}

// ---- CSV ----------------------------------------------------------------

/** One CSV cell. Text that a spreadsheet would run as a formula is
 * prefixed with an apostrophe (CSV injection). */
export function csvCell(value: string | number | null | undefined): string {
  if (value == null) return "";
  let s = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const dollars = (cents: number | null) => (cents == null ? "" : (cents / 100).toFixed(2));
const localDate = (d: Date | null) => (d ? dateStringInTimeZone(d, BOOKING_TIMEZONE) : "");
const SESSION: Record<string, string> = { training_session: "Training session", discovery_call: "Strategy call" };

export function paymentsCsv(rows: PaymentRow[]): string {
  const header = [
    "Paid on",
    "Client",
    "Email",
    "Session",
    "Session date",
    "Method",
    "Amount",
    "Refunded",
    "Refunded on",
    "Net",
    "Currency",
    "Booking #",
    "Stripe checkout",
  ];
  const lines = rows.map((r) =>
    [
      localDate(r.paidAt),
      r.clientName,
      r.clientEmail,
      r.sessionType ? (SESSION[r.sessionType] ?? r.sessionType) : "",
      localDate(r.sessionStart),
      r.method === "offsite" ? "Off-site" : "Card",
      dollars(r.amountCents),
      dollars(r.refundedCents),
      localDate(r.refundedAt),
      dollars(r.amountCents == null ? null : r.amountCents - (r.refundedCents ?? 0)),
      r.currency.toUpperCase(),
      r.bookingId,
      r.stripeId,
    ]
      .map(csvCell)
      .join(","),
  );
  // BOM so Excel opens it as UTF-8 (names with accents).
  return "﻿" + [header.join(","), ...lines].join("\r\n") + "\r\n";
}
