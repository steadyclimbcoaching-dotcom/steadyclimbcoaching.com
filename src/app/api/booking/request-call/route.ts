import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { MEETING_FORMATS, type MeetingFormat } from "@/lib/meetingFormat";
import { getAvailableSlots } from "@/lib/availability";
import { createCallRequestToken } from "@/lib/callRequestToken";
import { callRequestEmailHtml } from "@/lib/bookingEmails";
import { sendEmail } from "@/lib/email";
import { recordNotificationFailure } from "@/lib/notificationFailures";
import { isZoomConfigured } from "@/lib/video/zoom";
import { isGoogleMeetConfigured } from "@/lib/video/googleMeet";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
const SHORTLIST_PER_DAY = 2;
const SHORTLIST_MAX = 8;
const LINK_VALID_HOURS = 72;

const bodySchema = z.object({
  clientName: z.string().min(1).max(200),
  clientEmail: z.email(),
  videoProvider: z.enum(MEETING_FORMATS).optional(),
});

// Discovery-call request flow: no on-site time picker for this session
// type — the client submits just their name/email (+ how they'd like to
// meet), and we email a curated shortlist of open times as one-click
// confirm links (see lib/callRequestToken.ts + confirm-call/route.ts). The
// link itself carries the signed, tamper-proof booking intent — there's no
// DB row until they actually click one.
export async function POST(req: NextRequest) {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid payload" }, { status: 400 });
  }
  if (!process.env.BOOKING_LINK_SECRET) {
    return NextResponse.json({ error: "Booking links are not configured yet." }, { status: 503 });
  }

  const { clientName, clientEmail, videoProvider } = parsed.data;

  // Coaching is online only — see api/booking/route.ts.
  let videoProviderToStore: MeetingFormat = "online";
  if (videoProvider === "zoom" && isZoomConfigured()) videoProviderToStore = "zoom";
  else if (videoProvider === "google_meet" && (await isGoogleMeetConfigured())) videoProviderToStore = "google_meet";

  const days = await getAvailableSlots("discovery_call");
  const picks: string[] = [];
  for (const day of days) {
    if (picks.length >= SHORTLIST_MAX) break;
    picks.push(...day.slots.slice(0, SHORTLIST_PER_DAY));
  }
  const shortlist = picks.slice(0, SHORTLIST_MAX);

  if (shortlist.length === 0) {
    return NextResponse.json({ error: "No open times right now — please try again soon." }, { status: 503 });
  }

  const exp = Math.floor(Date.now() / 1000) + LINK_VALID_HOURS * 3600;
  const links = shortlist.map((slot) => ({
    slot,
    url: `${SITE_URL}/confirm-call?token=${encodeURIComponent(
      createCallRequestToken({
        email: clientEmail,
        name: clientName,
        videoProvider: videoProviderToStore,
        slot,
        exp,
      }),
    )}`,
  }));

  const result = await sendEmail({
    to: clientEmail,
    subject: "Pick a time for your free strategy call",
    html: callRequestEmailHtml({ clientName, links }),
  });

  if (!result.success) {
    console.error(`[request-call] failed to send availability email to ${clientEmail}:`, result.error);
    await recordNotificationFailure({
      context: "call_request_shortlist",
      recipientEmail: clientEmail,
      errorMessage: result.error ?? "unknown error",
    });
    return NextResponse.json({ error: "Couldn't send the email — please try again." }, { status: 502 });
  }

  return NextResponse.json({ success: true });
}
