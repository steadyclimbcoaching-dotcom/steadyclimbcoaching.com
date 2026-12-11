import { randomUUID } from "node:crypto";
import { and, eq, gt, inArray, isNull, lt } from "drizzle-orm";
import { db } from "@/lib/db";
import { availabilityRules, blockedDates, bookings, checkoutSessions } from "@/lib/db/schema";
import { BOOKING_TIMEZONE, getSessionTypes, type SessionTypeKey } from "@/lib/bookingConfig";
import { dayOfWeekForDateString, zonedTimeToUtc } from "@/lib/timezone";
import { overlaps } from "@/lib/availability";
import { type MeetingFormat } from "@/lib/meetingFormat";
import { createVideoMeetingIfNeeded } from "@/lib/video/createMeeting";
import { sendEmail } from "@/lib/email";
import { bookingConfirmationEmailHtml, questionnaireUrlFor } from "@/lib/bookingEmails";
import { recordNotificationFailure } from "@/lib/notificationFailures";

export type ManualPayment = { kind: "offsite"; amountCents: number } | { kind: "unpaid" } | { kind: "free" };

export interface ManualBookingInput {
  sessionType: SessionTypeKey;
  /** "YYYY-MM-DD" and minutes since midnight, both in BOOKING_TIMEZONE. */
  date: string;
  startMinutes: number;
  durationMinutes: number;
  clientName: string;
  clientEmail: string;
  meetingFormat: MeetingFormat;
  payment: ManualPayment;
  emailClient: boolean;
  /** Richard has seen the schedule warnings and wants it booked anyway. */
  confirmIssues: boolean;
}

export interface ScheduleIssue {
  kind: "past" | "outside_hours" | "blocked" | "overlap";
  message: string;
}

export type ManualBookingResult =
  | { ok: true; bookingId: number; clientEmailed: boolean }
  | { ok: false; status: 409; issues: ScheduleIssue[] }
  | { ok: false; status: 400 | 409; error: string };

function fmtMinutes(m: number) {
  const h = Math.floor(m / 60) % 24;
  return `${h % 12 || 12}:${String(m % 60).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

function fmtTime(d: Date) {
  return d.toLocaleTimeString("en-US", { timeZone: BOOKING_TIMEZONE, hour: "numeric", minute: "2-digit" });
}

/**
 * Everything about a proposed time Richard should know before booking it.
 * None of these stop a manual booking: he can book outside his hours or on
 * top of another session on purpose. They're shown so he does it knowingly.
 */
export async function findScheduleIssues(
  date: string,
  startMinutes: number,
  durationMinutes: number,
): Promise<ScheduleIssue[]> {
  const endMinutes = startMinutes + durationMinutes;
  const start = zonedTimeToUtc(date, startMinutes, BOOKING_TIMEZONE);
  const end = new Date(start.getTime() + durationMinutes * 60_000);
  const issues: ScheduleIssue[] = [];

  if (start < new Date()) {
    issues.push({ kind: "past", message: "This time has already passed. No emails will be sent." });
  }

  const [rules, blocks, clashes] = await Promise.all([
    db
      .select()
      .from(availabilityRules)
      .where(and(eq(availabilityRules.active, true), eq(availabilityRules.dayOfWeek, dayOfWeekForDateString(date)))),
    db.select().from(blockedDates).where(eq(blockedDates.date, date)),
    db
      .select()
      .from(bookings)
      .where(
        and(
          inArray(bookings.status, ["pending_payment", "confirmed"]),
          lt(bookings.scheduledStart, end),
          gt(bookings.scheduledEnd, start),
        ),
      ),
  ]);

  if (!rules.some((r) => r.startMinutes <= startMinutes && endMinutes <= r.endMinutes)) {
    issues.push({ kind: "outside_hours", message: "It's outside your weekly hours." });
  }
  for (const b of blocks) {
    if (b.startMinutes == null || b.endMinutes == null) {
      issues.push({ kind: "blocked", message: `You've blocked this whole day${b.reason ? ` (${b.reason})` : ""}.` });
    } else if (overlaps(startMinutes, endMinutes, b.startMinutes, b.endMinutes)) {
      issues.push({
        kind: "blocked",
        message: `You've blocked ${fmtMinutes(b.startMinutes)} – ${fmtMinutes(b.endMinutes)}${b.reason ? ` (${b.reason})` : ""}.`,
      });
    }
  }
  for (const c of clashes) {
    issues.push({
      kind: "overlap",
      message: `It overlaps ${c.clientName}'s booking, ${fmtTime(c.scheduledStart)} – ${fmtTime(c.scheduledEnd)}.`,
    });
  }
  return issues;
}

/**
 * A booking Richard enters himself (phone, text, in person). It's stored
 * 'confirmed' straight away, which is all it takes to remove the time from
 * the public booking page: availability is recomputed from held bookings.
 */
export async function createManualBooking(input: ManualBookingInput): Promise<ManualBookingResult> {
  const issues = await findScheduleIssues(input.date, input.startMinutes, input.durationMinutes);
  if (issues.length > 0 && !input.confirmIssues) return { ok: false, status: 409, issues };

  const start = zonedTimeToUtc(input.date, input.startMinutes, BOOKING_TIMEZONE);
  const end = new Date(start.getTime() + input.durationMinutes * 60_000);
  const isPast = start < new Date();
  const email = input.clientEmail.trim().toLowerCase();
  const name = input.clientName.trim();

  let booking: typeof bookings.$inferSelect;
  try {
    booking = await db.transaction(async (tx) => {
      const [b] = await tx
        .insert(bookings)
        .values({
          sessionType: input.sessionType,
          scheduledStart: start,
          scheduledEnd: end,
          clientName: name,
          clientEmail: email,
          status: "confirmed",
          videoProvider: input.meetingFormat,
          source: "admin",
          manualPayment: input.payment.kind,
        })
        .returning();
      if (input.payment.kind === "offsite") {
        await tx.insert(checkoutSessions).values(offsitePaymentRow(b.id, email, input.payment.amountCents));
      }
      return b;
    });
  } catch (err) {
    // The partial unique index allows one active booking per start time.
    if ((err as { cause?: { code?: string } }).cause?.code === "23505" || (err as { code?: string }).code === "23505") {
      return { ok: false, status: 409, error: "Another booking already starts at exactly this time." };
    }
    throw err;
  }

  // A session that's already happened is being logged, not arranged: no
  // meeting link and no email.
  if (isPast) return { ok: true, bookingId: booking.id, clientEmailed: false };

  const sessionTypes = await getSessionTypes();
  const label = sessionTypes[input.sessionType].label;
  const joinUrl = await createVideoMeetingIfNeeded({
    bookingId: booking.id,
    provider: input.meetingFormat,
    topic: `${input.sessionType === "discovery_call" ? "Strategy Call" : "Training Session"} — ${name}`,
    start,
    end,
    durationMinutes: input.durationMinutes,
    attendeeEmail: email,
  });

  let clientEmailed = false;
  if (input.emailClient) {
    const result = await sendEmail({
      to: email,
      subject: `You're booked — ${label.toLowerCase()}`,
      html: bookingConfirmationEmailHtml({
        clientName: name,
        start,
        label,
        joinUrl,
        meetingFormat: input.meetingFormat,
        // Same as a site booking: the questionnaire (and waiver) is for
        // training sessions, not the free call.
        questionnaireUrl: input.sessionType === "training_session" ? questionnaireUrlFor(email, booking.id) : undefined,
        // "Charged in full" means nothing for a free session.
        cancellationPolicy: input.sessionType === "training_session" && input.payment.kind !== "free",
      }),
    });
    clientEmailed = result.success;
    if (!result.success) {
      await recordNotificationFailure({
        context: "manual_booking_confirmation",
        recipientEmail: email,
        errorMessage: result.error ?? "unknown error",
        bookingId: booking.id,
      });
    }
  }
  return { ok: true, bookingId: booking.id, clientEmailed };
}

function offsitePaymentRow(bookingId: number, clientEmail: string, amountCents: number) {
  // A completed "checkout" so revenue, client totals and the Paid column
  // count it like any other payment. The random id can't collide with a
  // Stripe id or be guessed from the booking number.
  return {
    stripeCheckoutSessionId: `offsite_${randomUUID()}`,
    clientEmail,
    kind: "offsite",
    status: "completed",
    bookingId,
    amountCents,
    currency: "usd",
    completedAt: new Date(),
  };
}

/** "Not paid yet" → paid outside the site, once the money comes in. */
export async function markBookingPaidOffsite(
  bookingId: number,
  amountCents: number,
): Promise<{ ok: true } | { ok: false; status: 404 | 409; error: string }> {
  return db.transaction(async (tx) => {
    const [b] = await tx.select().from(bookings).where(eq(bookings.id, bookingId)).for("update");
    if (!b) return { ok: false, status: 404, error: "Booking not found." };
    if (b.source !== "admin" || b.manualPayment === "offsite") {
      return { ok: false, status: 409, error: "This booking already has a payment recorded." };
    }
    const [existing] = await tx
      .select({ id: checkoutSessions.id })
      .from(checkoutSessions)
      .where(
        and(
          eq(checkoutSessions.bookingId, bookingId),
          eq(checkoutSessions.status, "completed"),
          isNull(checkoutSessions.refundedAt),
        ),
      );
    if (existing) return { ok: false, status: 409, error: "This booking already has a payment recorded." };
    // The row lock above makes a double click wait, then see 'offsite'.
    await tx.update(bookings).set({ manualPayment: "offsite" }).where(eq(bookings.id, bookingId));
    await tx.insert(checkoutSessions).values(offsitePaymentRow(bookingId, b.clientEmail, amountCents));
    return { ok: true };
  });
}
