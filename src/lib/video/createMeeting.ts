import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { bookings } from "@/lib/db/schema";
import { createsMeetingLink, type MeetingFormat } from "@/lib/meetingFormat";
import { createZoomMeeting } from "@/lib/video/zoom";
import { createGoogleMeetMeeting } from "@/lib/video/googleMeet";

/** Creates the Zoom/Meet meeting for a booking and stores its link. Used by
 * the public booking route and by bookings Richard adds in the admin. */
export async function createVideoMeetingIfNeeded(opts: {
  bookingId: number;
  provider: MeetingFormat | null;
  topic: string;
  start: Date;
  end: Date;
  durationMinutes: number;
  attendeeEmail: string;
}): Promise<string | null> {
  if (!createsMeetingLink(opts.provider)) return null;

  try {
    if (opts.provider === "zoom") {
      const m = await createZoomMeeting({
        topic: opts.topic,
        startTime: opts.start,
        durationMinutes: opts.durationMinutes,
      });
      await db
        .update(bookings)
        .set({ videoJoinUrl: m.joinUrl, videoMeetingId: m.meetingId })
        .where(eq(bookings.id, opts.bookingId));
      return m.joinUrl;
    }

    const m = await createGoogleMeetMeeting({
      summary: opts.topic,
      startTime: opts.start,
      endTime: opts.end,
      attendeeEmail: opts.attendeeEmail,
    });
    await db
      .update(bookings)
      .set({ videoJoinUrl: m.joinUrl, videoMeetingId: m.meetingId })
      .where(eq(bookings.id, opts.bookingId));
    return m.joinUrl;
  } catch (err) {
    // Never fail the booking itself over a video-link failure — the client
    // is still genuinely booked. Logged so the trainer can send a manual
    // link (Reliability Patterns: honest degradation, not silent failure).
    console.error(`[booking] video meeting creation failed for booking ${opts.bookingId}:`, err);
    return null;
  }
}
