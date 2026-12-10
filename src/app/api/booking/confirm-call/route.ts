import { NextRequest, NextResponse } from "next/server";
import { createsMeetingLink } from "@/lib/meetingFormat";
import { after } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { bookings } from "@/lib/db/schema";
import { verifyCallRequestToken } from "@/lib/callRequestToken";
import { isSlotAvailable } from "@/lib/availability";
import { getSessionTypes } from "@/lib/bookingConfig";
import { sendEmail } from "@/lib/email";
import { notifyOwnerOfBooking } from "@/lib/ownerNotifications";
import { recordNotificationFailure } from "@/lib/notificationFailures";
import { bookingConfirmationEmailHtml, questionnairePathFor, questionnaireUrlFor } from "@/lib/bookingEmails";
import { createZoomMeeting } from "@/lib/video/zoom";
import { createGoogleMeetMeeting } from "@/lib/video/googleMeet";

const EXPIRED_OR_INVALID = "This link is invalid or has expired — reply to the original email and we'll send a new one.";
const SLOT_TAKEN = "That time was just taken — reply to the email and we'll find another.";

// GET: read-only preview for the confirm-call page — lets it show "confirm
// this time?" before anything is written. Deliberately does NOT confirm on
// GET (a mail client's link-preview/security scanner pre-fetching this URL
// must not silently consume a client's only shot at a slot).
export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") ?? "";
  const payload = verifyCallRequestToken(token);
  if (!payload) {
    return NextResponse.json({ error: EXPIRED_OR_INVALID }, { status: 400 });
  }

  const check = await isSlotAvailable("discovery_call", payload.slot);
  return NextResponse.json({
    name: payload.name,
    slot: payload.slot,
    videoProvider: payload.videoProvider,
    stillOpen: check.ok,
  });
}

const bodySchema = z.object({ token: z.string().min(1) });

// POST: the actual booking write, triggered by the page's "Confirm" button.
export async function POST(req: NextRequest) {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid payload" }, { status: 400 });
  }

  const payload = verifyCallRequestToken(parsed.data.token);
  if (!payload) {
    return NextResponse.json({ error: EXPIRED_OR_INVALID }, { status: 400 });
  }

  const check = await isSlotAvailable("discovery_call", payload.slot);
  if (!check.ok) {
    return NextResponse.json({ error: SLOT_TAKEN }, { status: 409 });
  }

  let inserted;
  try {
    inserted = await db
      .insert(bookings)
      .values({
        sessionType: "discovery_call",
        scheduledStart: new Date(payload.slot),
        scheduledEnd: check.end,
        clientName: payload.name,
        clientEmail: payload.email,
        status: "confirmed",
        videoProvider: payload.videoProvider,
      })
      .returning();
  } catch {
    // Partial unique index conflict — someone else confirmed this slot
    // between our pre-check and the insert.
    return NextResponse.json({ error: SLOT_TAKEN }, { status: 409 });
  }
  const booking = inserted[0];

  after(async () => {
    const sessionTypes = await getSessionTypes();
    let joinUrl: string | null = null;
    if (createsMeetingLink(payload.videoProvider)) {
      try {
        const meeting =
          payload.videoProvider === "zoom"
            ? await createZoomMeeting({
                topic: `Strategy Call — ${payload.name}`,
                startTime: booking.scheduledStart,
                durationMinutes: sessionTypes.discovery_call.durationMinutes,
              })
            : await createGoogleMeetMeeting({
                summary: `Strategy Call — ${payload.name}`,
                startTime: booking.scheduledStart,
                endTime: booking.scheduledEnd,
                attendeeEmail: payload.email,
              });
        joinUrl = meeting.joinUrl;
        await db
          .update(bookings)
          .set({ videoJoinUrl: meeting.joinUrl, videoMeetingId: meeting.meetingId })
          .where(eq(bookings.id, booking.id));
      } catch (err) {
        console.error(`[confirm-call] video meeting creation failed for booking ${booking.id}:`, err);
      }
    }

    const result = await sendEmail({
      to: payload.email,
      subject: "You're booked — free strategy call",
      html: bookingConfirmationEmailHtml({
        clientName: payload.name,
        start: booking.scheduledStart,
        label: sessionTypes.discovery_call.label,
        joinUrl,
        meetingFormat: payload.videoProvider,
        // Before the call, so Richard walks in already knowing their goals
        // and injuries — the "custom plan" step starts on the call itself.
        questionnaireUrl: questionnaireUrlFor(payload.email, booking.id),
      }),
    });
    if (!result.success) {
      console.error(`[confirm-call] confirmation email failed for booking ${booking.id}:`, result.error);
      await recordNotificationFailure({
        context: "discovery_call_confirmation",
        recipientEmail: payload.email,
        errorMessage: result.error ?? "unknown error",
        bookingId: booking.id,
      });
    }
    await notifyOwnerOfBooking({
      event: "booked",
      clientName: payload.name,
      clientEmail: payload.email,
      label: sessionTypes.discovery_call.label,
      start: booking.scheduledStart,
      meetingFormat: payload.videoProvider,
    });
  });

  // The confirmation page offers the questionnaire straight away, so it
  // doesn't depend on the confirmation email arriving.
  return NextResponse.json({
    status: "confirmed",
    start: payload.slot,
    questionnairePath: questionnairePathFor(payload.email, booking.id),
  });
}
