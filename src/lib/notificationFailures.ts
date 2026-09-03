import { db } from "@/lib/db";
import { notificationFailures } from "@/lib/db/schema";

// Records a notification that failed to send even after the Resend->SendGrid
// fallback, so it's visible on /admin instead of only a console.error.
// Best-effort: recording a failure must never itself throw and mask the
// original error, or block whatever after()/request path called it.
export async function recordNotificationFailure(opts: {
  context: string;
  recipientEmail: string;
  errorMessage: string;
  bookingId?: number;
}) {
  try {
    await db.insert(notificationFailures).values({
      context: opts.context,
      recipientEmail: opts.recipientEmail,
      errorMessage: opts.errorMessage,
      bookingId: opts.bookingId ?? null,
    });
  } catch (err) {
    console.error("[notificationFailures] failed to record a notification failure:", err);
  }
}
