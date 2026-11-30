import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { recordNotificationFailure } from "@/lib/notificationFailures";
import { BOOK_SESSION_URL, callFollowUpEmailHtml, questionnaireUrlFor } from "@/lib/bookingEmails";

// How long after a call ends before following up — long enough that it
// doesn't land mid-conversation, soon enough that the call is still fresh.
const FOLLOW_UP_AFTER_MS = 2 * 60 * 60_000;
// Never reach back further than this — e.g. on the first deploy, older calls
// shouldn't all get a "thanks for the call" email weeks later.
const MAX_AGE_MS = 3 * 24 * 60 * 60_000;
const BATCH = 25;

// Sends the one-time post-call email ("book your first session", plus the
// questionnaire link if it isn't done) to free-strategy-call clients who
// haven't booked a paid session since. Each call is claimed by setting
// follow_up_sent_at in the same statement that selects it (FOR UPDATE SKIP
// LOCKED), so overlapping runs can't double-send. A failed send is NOT
// retried — it's surfaced on the admin dashboard like every other failed
// notification, rather than re-emailing on every scheduled run.
export async function GET(req: NextRequest) {
  // Sent by .github/workflows/scheduled-jobs.yml (formerly Vercel Cron).
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const now = Date.now();
  const endedBefore = new Date(now - FOLLOW_UP_AFTER_MS).toISOString();
  const endedAfter = new Date(now - MAX_AGE_MS).toISOString();

  // Calls whose client has since booked (or is paying for) a training
  // session are claimed too, but marked without emailing — they're past
  // this step already.
  const claimed = (await db.execute(sql`
    with due as (
      select b.id from bookings b
      where b.session_type = 'discovery_call' and b.status = 'confirmed'
        and b.follow_up_sent_at is null
        and b.scheduled_end <= ${endedBefore}::timestamptz
        and b.scheduled_end > ${endedAfter}::timestamptz
      order by b.scheduled_end
      limit ${BATCH}
      for update skip locked
    )
    update bookings b set follow_up_sent_at = now()
    from due where b.id = due.id
    returning b.id, b.client_name, b.client_email,
      exists (
        select 1 from bookings t
        where lower(t.client_email) = lower(b.client_email)
          and t.session_type = 'training_session'
          and t.status in ('confirmed', 'pending_payment')
      ) as already_booked,
      exists (
        select 1 from questionnaire_responses q where lower(q.client_email) = lower(b.client_email)
      ) as has_questionnaire
  `)) as unknown as {
    id: string;
    client_name: string;
    client_email: string;
    already_booked: boolean;
    has_questionnaire: boolean;
  }[];

  let sent = 0;
  for (const call of claimed) {
    if (call.already_booked) continue;
    const bookingId = Number(call.id);
    const result = await sendEmail({
      to: call.client_email,
      subject: "Your next step — book your first session",
      html: callFollowUpEmailHtml({
        clientName: call.client_name,
        bookUrl: BOOK_SESSION_URL,
        questionnaireUrl: call.has_questionnaire ? undefined : questionnaireUrlFor(call.client_email, bookingId),
      }),
    });
    if (result.success) {
      sent += 1;
    } else {
      console.error(`[call-follow-ups] follow-up email failed for booking ${bookingId}:`, result.error);
      await recordNotificationFailure({
        context: "call_follow_up",
        recipientEmail: call.client_email,
        errorMessage: result.error ?? "unknown error",
        bookingId,
      });
    }
  }

  return NextResponse.json({ claimed: claimed.length, sent });
}
