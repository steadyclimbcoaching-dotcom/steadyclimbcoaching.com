import { and, asc, eq, getTableColumns, gte, inArray, isNull, lt, desc, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { availabilityRules, blockedDates, bookings, checkoutSessions, notificationFailures } from "@/lib/db/schema";
import { BOOKING_TIMEZONE } from "@/lib/bookingConfig";
import { getAvailableSlots, splitBlocks } from "@/lib/availability";
import { dateStringInTimeZone } from "@/lib/timezone";
import { classifyTrafficSource } from "@/lib/trafficSource";
import { questionnaireUrlFor } from "@/lib/bookingEmails";
import {
  bucketIndexFor,
  buildBuckets,
  scheduleUtilization,
  weekdayHourCounts,
  type DateRange,
} from "@/lib/adminMetricsMath";

// Everything the admin overview shows, read straight from this app's own
// tables. Each query is filtered by a date range or a LIMIT (Reliability
// Patterns: no unbounded reads). Raw-SQL results come back with
// timestamps as strings (drizzle's postgres-js driver disables the
// driver's own date parsing), hence the `new Date(...)` conversions.

type Row = Record<string, unknown>;
const num = (v: unknown) => Number(v ?? 0);

async function rows<T extends Row>(query: ReturnType<typeof sql>): Promise<T[]> {
  return (await db.execute(query)) as unknown as T[];
}

const TZ = BOOKING_TIMEZONE;

// Date parameters in raw SQL must go over the wire as ISO strings — the
// driver's own Date serialization is disabled by drizzle.
const ts = (d: Date) => sql`${d.toISOString()}::timestamptz`;

export interface PeriodTotals {
  revenueCents: number;
  offsiteRevenueCents: number; // the part Richard recorded as paid off-site
  paidCheckouts: number;
  paidWithoutAmount: number; // completed before amounts were recorded
  paidSessions: number;
  strategyCalls: number;
  callCohort: number;
  callConverted: number;
  uniqueVisitors: number;
  checkoutsCompleted: number;
  checkoutsExpired: number;
  bookingsCreated: number;
  bookingsLost: number; // cancelled or expired
  avgLeadDays: number | null;
}

async function periodTotals(start: Date, end: Date): Promise<PeriodTotals> {
  const [revenue, booked, conversion, visitors, checkouts, lost] = await Promise.all([
    rows<{ cents: string; offsite: string; n: string; missing: string }>(sql`
      select coalesce(sum(amount_cents - coalesce(refunded_cents, 0)), 0) as cents,
             coalesce(sum(amount_cents - coalesce(refunded_cents, 0)) filter (where kind = 'offsite'), 0) as offsite,
             count(*) as n,
             count(*) filter (where amount_cents is null) as missing
      from checkout_sessions
      where status = 'completed' and completed_at >= ${ts(start)} and completed_at < ${ts(end)}`),
    rows<{ session_type: string; n: string; lead: string | null }>(sql`
      select session_type, count(*) as n,
             avg(extract(epoch from scheduled_start - created_at)) / 86400 as lead
      from bookings
      where status = 'confirmed' and created_at >= ${ts(start)} and created_at < ${ts(end)}
      group by session_type`),
    // Cohort = people whose FIRST strategy call was booked in this window;
    // converted = those who went on to book a paid session after it (any
    // time up to now). Matched on lower-cased email.
    rows<{ cohort: string; converted: string }>(sql`
      with first_call as (
        select lower(client_email) as email, min(created_at) as first_at
        from bookings
        where session_type = 'discovery_call' and status = 'confirmed'
        group by 1
      )
      select count(*) as cohort,
             count(*) filter (where exists (
               select 1 from bookings b
               where lower(b.client_email) = fc.email
                 and b.session_type = 'training_session' and b.status = 'confirmed'
                 and b.created_at > fc.first_at)) as converted
      from first_call fc
      where fc.first_at >= ${ts(start)} and fc.first_at < ${ts(end)}`),
    rows<{ n: string }>(sql`
      select count(distinct session_id) as n from funnel_events
      where event_type = 'visitor' and created_at >= ${ts(start)} and created_at < ${ts(end)}`),
    // Still-pending checkouts are in flight, not abandoned — excluded.
    rows<{ completed: string; expired: string }>(sql`
      select count(*) filter (where status = 'completed') as completed,
             count(*) filter (where status = 'expired') as expired
      from checkout_sessions
      -- Off-site payments Richard recorded never had a checkout page to abandon.
      where kind <> 'offsite' and created_at >= ${ts(start)} and created_at < ${ts(end)}`),
    rows<{ total: string; lost: string }>(sql`
      select count(*) as total,
             count(*) filter (where status in ('cancelled', 'expired')) as lost
      from bookings where created_at >= ${ts(start)} and created_at < ${ts(end)}`),
  ]);

  const byType = Object.fromEntries(booked.map((b) => [b.session_type, b]));
  const totalBooked = booked.reduce((s, b) => s + num(b.n), 0);
  const leadWeighted = booked.reduce((s, b) => s + num(b.lead) * num(b.n), 0);

  return {
    revenueCents: num(revenue[0]?.cents),
    offsiteRevenueCents: num(revenue[0]?.offsite),
    paidCheckouts: num(revenue[0]?.n),
    paidWithoutAmount: num(revenue[0]?.missing),
    paidSessions: num(byType.training_session?.n),
    strategyCalls: num(byType.discovery_call?.n),
    callCohort: num(conversion[0]?.cohort),
    callConverted: num(conversion[0]?.converted),
    uniqueVisitors: num(visitors[0]?.n),
    checkoutsCompleted: num(checkouts[0]?.completed),
    checkoutsExpired: num(checkouts[0]?.expired),
    bookingsCreated: num(lost[0]?.total),
    bookingsLost: num(lost[0]?.lost),
    avgLeadDays: totalBooked > 0 ? leadWeighted / totalBooked : null,
  };
}

export interface TrendPoint {
  label: string;
  revenue: number; // dollars, for the chart axis
  paidSessions: number;
  strategyCalls: number;
}

async function trend(range: DateRange): Promise<TrendPoint[]> {
  const buckets = buildBuckets(range, TZ);
  const points: TrendPoint[] = buckets.map((b) => ({ label: b.label, revenue: 0, paidSessions: 0, strategyCalls: 0 }));
  const [revenue, booked] = await Promise.all([
    rows<{ day: string; cents: string }>(sql`
      select to_char(completed_at at time zone ${TZ}, 'YYYY-MM-DD') as day, coalesce(sum(amount_cents - coalesce(refunded_cents, 0)), 0) as cents
      from checkout_sessions
      where status = 'completed' and completed_at >= ${ts(range.start)} and completed_at < ${ts(range.end)}
      group by 1`),
    rows<{ day: string; session_type: string; n: string }>(sql`
      select to_char(created_at at time zone ${TZ}, 'YYYY-MM-DD') as day, session_type, count(*) as n
      from bookings
      where status = 'confirmed' and created_at >= ${ts(range.start)} and created_at < ${ts(range.end)}
      group by 1, 2`),
  ]);
  for (const r of revenue) {
    const i = bucketIndexFor(buckets, r.day);
    if (i >= 0) points[i].revenue += num(r.cents) / 100;
  }
  for (const r of booked) {
    const i = bucketIndexFor(buckets, r.day);
    if (i < 0) continue;
    if (r.session_type === "training_session") points[i].paidSessions += num(r.n);
    else points[i].strategyCalls += num(r.n);
  }
  return points;
}

export interface FunnelStep {
  label: string;
  count: number;
  hint: string;
  // Index of the step this one's drop-off is measured against. "Booked"
  // compares to "Started booking", not the paid-only checkout step before
  // it (free calls never pass through checkout).
  comparesTo: number | null;
}

// Visitors / started / checkout come from on-site events (distinct browser
// sessions). "Booked" comes from the bookings table itself — the source of
// truth — because only the free-call flow ever fired a browser
// "booking_completed" event, so that event undercounts paid bookings.
async function funnel(range: DateRange, booked: number): Promise<FunnelStep[]> {
  const counts = await rows<{ event_type: string; n: string }>(sql`
    select event_type, count(distinct session_id) as n from funnel_events
    where event_type in ('visitor', 'booking_started', 'checkout_started')
      and created_at >= ${ts(range.start)} and created_at < ${ts(range.end)}
    group by event_type`);
  const by = Object.fromEntries(counts.map((c) => [c.event_type, num(c.n)]));
  return [
    { label: "Visited the site", count: by.visitor ?? 0, hint: "Unique browser sessions", comparesTo: null },
    { label: "Started booking", count: by.booking_started ?? 0, hint: "Submitted a booking form", comparesTo: 0 },
    { label: "Went to checkout", count: by.checkout_started ?? 0, hint: "Paid sessions only — sent to Stripe", comparesTo: 1 },
    { label: "Booked", count: booked, hint: "Confirmed calls + paid sessions", comparesTo: 1 },
  ];
}

export interface SourceRow {
  source: string;
  visitors: number;
}

const MAX_SOURCE_SESSIONS = 20_000;

async function trafficSources(range: DateRange): Promise<SourceRow[]> {
  // First visitor event of each session carries where it came from.
  const firstVisits = await rows<{ metadata: unknown }>(sql`
    select distinct on (session_id) metadata from funnel_events
    where event_type = 'visitor' and created_at >= ${ts(range.start)} and created_at < ${ts(range.end)}
    order by session_id, created_at
    limit ${MAX_SOURCE_SESSIONS}`);
  const tally = new Map<string, number>();
  for (const v of firstVisits) {
    const label = classifyTrafficSource(v.metadata);
    tally.set(label, (tally.get(label) ?? 0) + 1);
  }
  return [...tally.entries()]
    .map(([source, visitors]) => ({ source, visitors }))
    .sort((a, b) => b.visitors - a.visitors);
}

export interface ScheduleSummary {
  next7: ReturnType<typeof scheduleUtilization>;
  next14: ReturnType<typeof scheduleUtilization>;
  nextOpen: { training: string | null; call: string | null };
  hasRules: boolean;
}

async function schedule(now: Date): Promise<ScheduleSummary> {
  const horizon = new Date(now.getTime() + 14 * 24 * 60 * 60_000);
  const [rules, blocked, active, trainingSlots, callSlots] = await Promise.all([
    db.select().from(availabilityRules).where(eq(availabilityRules.active, true)),
    db.select({ date: blockedDates.date, startMinutes: blockedDates.startMinutes, endMinutes: blockedDates.endMinutes }).from(blockedDates).where(gte(blockedDates.date, dateStringInTimeZone(now, TZ))),
    db
      .select({ start: bookings.scheduledStart, end: bookings.scheduledEnd })
      .from(bookings)
      .where(
        and(
          inArray(bookings.status, ["pending_payment", "confirmed"]),
          lt(bookings.scheduledStart, horizon),
          gte(bookings.scheduledEnd, now),
        ),
      ),
    getAvailableSlots("training_session"),
    getAvailableSlots("discovery_call"),
  ]);
  const { wholeDays, partial } = splitBlocks(blocked);
  const base = { rules, blockedDates: wholeDays, blockedTimes: partial, bookings: active, now, timeZone: TZ };
  return {
    next7: scheduleUtilization({ ...base, days: 7 }),
    next14: scheduleUtilization({ ...base, days: 14 }),
    nextOpen: {
      training: trainingSlots[0]?.slots[0] ?? null,
      call: callSlots[0]?.slots[0] ?? null,
    },
    hasRules: rules.length > 0,
  };
}

const HEATMAP_LOOKBACK_DAYS = 180;

async function busiestTimes(now: Date): Promise<{ grid: number[][]; total: number }> {
  const since = new Date(now.getTime() - HEATMAP_LOOKBACK_DAYS * 24 * 60 * 60_000);
  const starts = await db
    .select({ start: bookings.scheduledStart })
    .from(bookings)
    .where(and(eq(bookings.status, "confirmed"), gte(bookings.scheduledStart, since)))
    .limit(5000);
  return { grid: weekdayHourCounts(starts.map((s) => s.start), TZ), total: starts.length };
}

export interface PrepItem {
  bookingId: number;
  clientName: string;
  clientEmail: string;
  scheduledStart: Date;
  hasQuestionnaire: boolean;
  waiverSigned: boolean;
  questionnaireUrl: string; // absolute — Richard copies it to text/email the client
}

// Upcoming paid sessions and whether the client has done their prep —
// linked to the booking directly or, failing that, by email.
async function prepChecklist(now: Date): Promise<PrepItem[]> {
  const horizon = new Date(now.getTime() + 14 * 24 * 60 * 60_000);
  const result = await rows<{
    id: string; client_name: string; client_email: string; scheduled_start: string;
    has_q: boolean; waiver: boolean;
  }>(sql`
    select b.id, b.client_name, b.client_email, b.scheduled_start,
           q.id is not null as has_q, coalesce(q.waiver_signed_at is not null, false) as waiver
    from bookings b
    left join lateral (
      select id, waiver_signed_at from questionnaire_responses qr
      where qr.booking_id = b.id or lower(qr.client_email) = lower(b.client_email)
      order by (qr.booking_id = b.id) desc nulls last, qr.waiver_signed_at desc nulls last, qr.created_at desc
      limit 1
    ) q on true
    where b.session_type = 'training_session' and b.status = 'confirmed'
      and b.scheduled_start >= ${ts(now)} and b.scheduled_start < ${ts(horizon)}
    order by b.scheduled_start
    limit 25`);
  return result.map((r) => ({
    bookingId: num(r.id),
    clientName: r.client_name,
    clientEmail: r.client_email,
    scheduledStart: new Date(r.scheduled_start),
    hasQuestionnaire: Boolean(r.has_q),
    waiverSigned: Boolean(r.waiver),
    questionnaireUrl: questionnaireUrlFor(r.client_email, num(r.id)),
  }));
}

export async function getUpcomingBookings(limit: number) {
  return db
    .select({
      ...getTableColumns(bookings),
      // The completed payment, if any, so the dashboard can offer a refund
      // alongside Cancel.
      amountCents: checkoutSessions.amountCents,
      currency: checkoutSessions.currency,
      refundedAt: checkoutSessions.refundedAt,
      paymentKind: checkoutSessions.kind,
    })
    .from(bookings)
    .leftJoin(
      checkoutSessions,
      and(eq(checkoutSessions.bookingId, bookings.id), eq(checkoutSessions.status, "completed")),
    )
    .where(and(gte(bookings.scheduledStart, new Date()), inArray(bookings.status, ["pending_payment", "confirmed"])))
    .orderBy(asc(bookings.scheduledStart))
    .limit(limit);
}

export async function getUnacknowledgedNotificationFailures() {
  return db
    .select()
    .from(notificationFailures)
    .where(isNull(notificationFailures.acknowledgedAt))
    .orderBy(desc(notificationFailures.createdAt))
    .limit(25);
}

export async function getOverview(range: DateRange, now: Date) {
  const [current, previous, trendPoints, sources, scheduleSummary, heatmap, prep] = await Promise.all([
    periodTotals(range.start, range.end),
    periodTotals(range.prevStart, range.prevEnd),
    trend(range),
    trafficSources(range),
    schedule(now),
    busiestTimes(now),
    prepChecklist(now),
  ]);
  const funnelSteps = await funnel(range, current.paidSessions + current.strategyCalls);
  return { current, previous, trend: trendPoints, funnel: funnelSteps, sources, schedule: scheduleSummary, heatmap, prep };
}

export type Overview = Awaited<ReturnType<typeof getOverview>>;
