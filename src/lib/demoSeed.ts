import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  availabilityRules,
  blockedDates,
  bookings,
  checkoutSessions,
  clientNotes,
  clientTags,
  funnelEvents,
  integrationSettings,
  notificationFailures,
  pageBlocks,
  questionnaireResponses,
  siteSections,
} from "@/lib/db/schema";
import { IS_DEMO } from "@/lib/brand";
import { BOOKING_TIMEZONE } from "@/lib/bookingConfig";
import { dateStringInTimeZone, zonedTimeToUtc } from "@/lib/timezone";
import {
  DEFAULT_BIO_CONTENT,
  DEFAULT_BOOKING_CONTENT,
  DEFAULT_GALLERY_CONTENT,
  DEFAULT_HERO_CONTENT,
  DEFAULT_PAIN_POINT_CONTENT,
  DEFAULT_PRICING_CONTENT,
  DEFAULT_ROI_CALCULATOR_CONTENT,
  DEFAULT_TESTIMONIALS_CONTENT,
} from "@/lib/sectionDefaults";

/**
 * Sample data for the public demo site: a made-up trainer's last few
 * months, with dates relative to now so the dashboard always looks current.
 * Every address is @example.com (reserved, never delivered). Wipes the
 * whole database first, so it refuses to run anywhere but the demo.
 */

const SEEDED_AT_KEY = "demo_seeded_at";
/** Reset the sample data once it's this old. */
export const DEMO_RESET_HOURS = 24;

const PRICE_CENTS = 9500;
const DAY = 86_400_000;

interface Regular {
  name: string;
  /** Weekdays they train, 0 = Sunday. */
  days: number[];
  /** Local start time, minutes since midnight. */
  at: number;
  /** First session, weeks ago. */
  fromWeeks: number;
  /** Last session in weeks from now (negative = stopped that long ago). */
  untilWeeks: number;
  /** Paid in cash or by transfer, entered in the admin. */
  offsite?: boolean;
}

const REGULARS: Regular[] = [
  { name: "Maya Chen", days: [1, 4], at: 7 * 60, fromWeeks: 14, untilWeeks: 2 },
  { name: "Daniel Brooks", days: [2], at: 17 * 60, fromWeeks: 12, untilWeeks: 2 },
  { name: "Priya Patel", days: [3], at: 8 * 60, fromWeeks: 9, untilWeeks: 2 },
  { name: "Marcus Johnson", days: [5], at: 16 * 60, fromWeeks: 7, untilWeeks: 1 },
  { name: "Elena Rossi", days: [6], at: 9 * 60, fromWeeks: 6, untilWeeks: 2, offsite: true },
  { name: "Grace Liu", days: [1], at: 18 * 60, fromWeeks: 5, untilWeeks: 2 },
  // Gone quiet: trained for a while, then stopped.
  { name: "Sarah Kim", days: [2], at: 7 * 60, fromWeeks: 15, untilWeeks: -6 },
  { name: "James O'Neill", days: [4], at: 17 * 60, fromWeeks: 11, untilWeeks: -5 },
];

const emailOf = (name: string) =>
  `${name.toLowerCase().replace(/[^a-z]+/g, ".").replace(/^\.|\.$/g, "")}@example.com`;

const BLOCKS: { blockType: string; content: unknown }[] = [
  { blockType: "hero", content: DEFAULT_HERO_CONTENT },
  { blockType: "pain_point", content: DEFAULT_PAIN_POINT_CONTENT },
  { blockType: "gallery", content: DEFAULT_GALLERY_CONTENT },
  { blockType: "testimonials", content: DEFAULT_TESTIMONIALS_CONTENT },
  { blockType: "roi_calculator", content: DEFAULT_ROI_CALCULATOR_CONTENT },
  { blockType: "bio", content: DEFAULT_BIO_CONTENT },
  { blockType: "booking", content: DEFAULT_BOOKING_CONTENT },
  { blockType: "pricing", content: DEFAULT_PRICING_CONTENT },
];

/** Small deterministic generator, so a reset always looks the same. */
function random(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1_103_515_245 + 12_345) % 2_147_483_648;
    return s / 2_147_483_648;
  };
}

export async function lastDemoSeed(): Promise<Date | null> {
  const [row] = await db.select().from(integrationSettings).where(eq(integrationSettings.key, SEEDED_AT_KEY));
  return row ? new Date(row.value) : null;
}

/** Reseeds when the data is older than DEMO_RESET_HOURS (or missing). */
export async function resetDemoIfStale(now = new Date()): Promise<boolean> {
  const last = await lastDemoSeed();
  if (last && now.getTime() - last.getTime() < DEMO_RESET_HOURS * 3_600_000) return false;
  await seedDemoData(now);
  return true;
}

export async function seedDemoData(now = new Date()): Promise<void> {
  if (!IS_DEMO && process.env.NODE_ENV !== "test") {
    throw new Error("Refusing to seed: this isn't the demo site (NEXT_PUBLIC_SITE_PROFILE=demo).");
  }
  const rand = random(42);
  const today = dateStringInTimeZone(now, BOOKING_TIMEZONE);
  const dayStr = (offset: number) => {
    const [y, m, d] = today.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d + offset)).toISOString().slice(0, 10);
  };
  const at = (offset: number, minutes: number) => zonedTimeToUtc(dayStr(offset), minutes, BOOKING_TIMEZONE);
  const weekday = (offset: number) => new Date(`${dayStr(offset)}T12:00:00Z`).getUTCDay();
  const past = (d: Date) => d.getTime() < now.getTime();
  const before = (d: Date, days: number) => new Date(Math.min(d.getTime() - days * DAY, now.getTime() - 3_600_000));

  const taken = new Set<number>();
  type BookingRow = typeof bookings.$inferInsert;
  type PaymentRow = Omit<typeof checkoutSessions.$inferInsert, "bookingId">;
  const planned: { booking: BookingRow; payment?: PaymentRow }[] = [];

  function add(
    name: string,
    type: "discovery_call" | "training_session",
    start: Date,
    opts: { status?: string; offsite?: boolean; unpaid?: boolean; refunded?: boolean; provider?: string } = {},
  ) {
    if (taken.has(start.getTime())) return;
    if (opts.status !== "cancelled") taken.add(start.getTime());
    const email = emailOf(name);
    const minutes = type === "discovery_call" ? 15 : 60;
    const createdAt = before(start, 3 + Math.floor(rand() * 5));
    const admin = opts.offsite || opts.unpaid;
    const booking: BookingRow = {
      sessionType: type,
      scheduledStart: start,
      scheduledEnd: new Date(start.getTime() + minutes * 60_000),
      clientName: name,
      clientEmail: email,
      status: opts.status ?? "confirmed",
      source: admin ? "admin" : "site",
      manualPayment: opts.offsite ? "offsite" : opts.unpaid ? "unpaid" : null,
      videoProvider: opts.provider ?? (type === "discovery_call" ? "online" : rand() < 0.5 ? "in_person" : "online"),
      questionnaireSent: type === "training_session",
      followUpSentAt: type === "discovery_call" && past(start) ? new Date(start.getTime() + 2 * 3_600_000) : null,
      cancelledAt: opts.status === "cancelled" ? before(start, 1) : null,
      createdAt,
    };
    let payment: PaymentRow | undefined;
    if (type === "training_session" && !opts.unpaid) {
      const id = Math.floor(rand() * 1e12).toString(36);
      payment = opts.offsite
        ? {
            stripeCheckoutSessionId: `offsite_demo_${id}`,
            clientEmail: email,
            kind: "offsite",
            status: "completed",
            amountCents: PRICE_CENTS,
            currency: "usd",
            createdAt: past(start) ? start : createdAt,
            completedAt: past(start) ? start : createdAt,
          }
        : {
            stripeCheckoutSessionId: `cs_test_demo${id}`,
            clientEmail: email,
            kind: "one_time_session",
            status: "completed",
            amountCents: PRICE_CENTS,
            currency: "usd",
            createdAt,
            completedAt: createdAt,
            refundedCents: opts.refunded ? PRICE_CENTS : null,
            refundedAt: opts.refunded ? before(start, 1) : null,
          };
    }
    planned.push({ booking, payment });
  }

  // Regulars: a strategy call first, then their weekly sessions.
  for (const r of REGULARS) {
    const firstDay = -r.fromWeeks * 7;
    add(r.name, "discovery_call", at(firstDay - 4, 12 * 60 + Math.floor(rand() * 4) * 15));
    for (let off = firstDay; off <= r.untilWeeks * 7; off++) {
      if (!r.days.includes(weekday(off))) continue;
      // The odd missed week, as in real life.
      if (rand() < 0.08) continue;
      add(r.name, "training_session", at(off, r.at), { offsite: r.offsite });
    }
  }

  // New client: call last week, first session in a few days.
  add("Tom Walsh", "discovery_call", at(-8, 12 * 60 + 30));
  add("Tom Walsh", "training_session", at(3, 8 * 60));
  // Leads: one call coming up, one just had.
  add("Aisha Khan", "discovery_call", at(2, 11 * 60 + 30));
  add("Ben Foster", "discovery_call", at(-3, 11 * 60));
  // Gone cold: had a call, never booked.
  add("Lucy Martin", "discovery_call", at(-12, 12 * 60 + 15));
  add("Omar Haddad", "discovery_call", at(-21, 11 * 60 + 45));
  add("Hannah Wright", "discovery_call", at(-17, 12 * 60 + 45));
  // Paid on the site, then cancelled and refunded.
  add("Chris Doyle", "discovery_call", at(-16, 11 * 60 + 15));
  add("Chris Doyle", "training_session", at(-9, 18 * 60), { status: "cancelled", refunded: true });
  // Added in the admin, not paid yet: shows on the bell.
  add("Nina Alvarez", "discovery_call", at(-20, 12 * 60));
  add("Nina Alvarez", "training_session", at(-13, 10 * 60), { offsite: true });
  add("Nina Alvarez", "training_session", at(-6, 10 * 60), { unpaid: true });
  add("Nina Alvarez", "training_session", at(1, 10 * 60), { unpaid: true });

  await db.transaction(async (tx) => {
    await tx.execute(sql`
      TRUNCATE TABLE bookings, checkout_sessions, processed_webhook_events, availability_rules,
        blocked_dates, site_sections, page_blocks, notification_failures, funnel_events,
        questionnaire_responses, client_notes, client_tags
      RESTART IDENTITY CASCADE`);
    await tx.delete(integrationSettings).where(sql`${integrationSettings.key} not like 'mfa:%'`);

    for (const [i, b] of BLOCKS.entries()) {
      await tx.insert(pageBlocks).values({ blockType: b.blockType, content: b.content, sortOrder: i });
    }
    await tx.insert(siteSections).values({
      key: "pricing_config",
      content: { amountCents: PRICE_CENTS, label: "Single session", durationMinutes: 60, discoveryCallDurationMinutes: 15 },
      sortOrder: 0,
    });

    // Weekdays 7–12 and 16–19, Saturday mornings.
    const rules = [1, 2, 3, 4, 5].flatMap((d) => [
      { dayOfWeek: d, startMinutes: 7 * 60, endMinutes: 12 * 60 },
      { dayOfWeek: d, startMinutes: 16 * 60, endMinutes: 19 * 60 },
    ]);
    rules.push({ dayOfWeek: 6, startMinutes: 8 * 60, endMinutes: 12 * 60 });
    await tx.insert(availabilityRules).values(rules);
    await tx.insert(blockedDates).values({ date: dayStr(9), reason: "Coaching conference" });

    for (const p of planned) {
      const [b] = await tx.insert(bookings).values(p.booking).returning({ id: bookings.id });
      if (p.payment) await tx.insert(checkoutSessions).values({ ...p.payment, bookingId: b.id });
    }

    // Intake forms with signed waivers for everyone who trains.
    const trainees = [...new Set(planned.filter((p) => p.booking.sessionType === "training_session").map((p) => p.booking.clientName))];
    const goals = [
      "Get stronger and keep up with my kids",
      "Run a half marathon in the spring",
      "Build a routine I can stick to around work",
      "Lose some weight and feel fitter",
      "Get back into lifting safely",
    ];
    for (const [i, name] of trainees.entries()) {
      const first = planned.find((p) => p.booking.clientName === name && p.booking.sessionType === "training_session")!;
      const signed = before(first.booking.scheduledStart as Date, 1);
      await tx.insert(questionnaireResponses).values({
        clientEmail: emailOf(name),
        clientName: name,
        goals: goals[i % goals.length],
        activityLevel: ["Lightly active", "Moderately active", "Very active"][i % 3],
        injuriesLimitations: null,
        availability: ["Early mornings", "Evenings after 5", "Weekends"][i % 3],
        consentBasis: "questionnaire_form_submission",
        waiverSignedAt: signed,
        createdAt: signed,
      });
    }

    const owner = "client";
    await tx.insert(clientNotes).values([
      { clientEmail: emailOf("Maya Chen"), body: "Prefers early starts. Working towards a 60 kg deadlift by summer.", authorRole: owner, createdAt: at(-30, 9 * 60) },
      { clientEmail: emailOf("Daniel Brooks"), body: "Travels for work every other month; offer online sessions those weeks.", authorRole: owner, createdAt: at(-45, 18 * 60) },
      { clientEmail: emailOf("Sarah Kim"), body: "Paused for a new job. Check in after the holidays.", authorRole: owner, createdAt: at(-40, 8 * 60) },
      { clientEmail: emailOf("Ben Foster"), body: "Interested in a 3-month block. Send prices.", authorRole: owner, createdAt: at(-3, 11 * 60 + 30) },
    ]);
    await tx.insert(clientTags).values([
      { clientEmail: emailOf("Maya Chen"), tag: "VIP" },
      { clientEmail: emailOf("Daniel Brooks"), tag: "VIP" },
      { clientEmail: emailOf("Maya Chen"), tag: "Mornings" },
      { clientEmail: emailOf("Priya Patel"), tag: "Mornings" },
      { clientEmail: emailOf("Daniel Brooks"), tag: "Online" },
      { clientEmail: emailOf("Elena Rossi"), tag: "In person" },
      { clientEmail: emailOf("Priya Patel"), tag: "Marathon prep" },
    ]);

    // One email that didn't go out, for the bell and the dashboard.
    await tx.insert(notificationFailures).values({
      context: "booking_confirmation",
      recipientEmail: emailOf("Tom Walsh"),
      errorMessage: "Demo: the mail server timed out",
      createdAt: before(now, 1),
    });

    // Site visits for the last 60 days, from a mix of sources.
    const sources: (Record<string, string> | null)[] = [
      { utm_source: "instagram" },
      { utm_source: "google" },
      { ref: "https://www.google.com/" },
      { utm_source: "facebook" },
      null,
      null,
    ];
    const visits: (typeof funnelEvents.$inferInsert)[] = [];
    for (let d = 60; d >= 0; d--) {
      const n = 6 + Math.floor(rand() * 10);
      for (let v = 0; v < n; v++) {
        const t = new Date(now.getTime() - d * DAY - Math.floor(rand() * DAY));
        if (!past(t)) continue;
        const sessionId = `demo-${d}-${v}`;
        visits.push({ eventType: "visitor", sessionId, metadata: sources[Math.floor(rand() * sources.length)], createdAt: t });
        if (rand() < 0.2) visits.push({ eventType: "booking_started", sessionId, createdAt: new Date(t.getTime() + 60_000) });
      }
    }
    for (let i = 0; i < visits.length; i += 500) await tx.insert(funnelEvents).values(visits.slice(i, i + 500));

    await tx.insert(integrationSettings).values([
      { key: "income_goal_monthly_cents", value: String(400_000) },
      { key: SEEDED_AT_KEY, value: now.toISOString() },
    ]);
  });
}
