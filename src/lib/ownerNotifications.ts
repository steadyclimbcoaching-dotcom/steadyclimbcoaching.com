import { sendEmail } from "@/lib/email";
import { LEGAL } from "@/lib/legal";
import { ownerBookingNoticeHtml } from "@/lib/bookingEmails";

// Booking notices go to the business inbox (the site's public contact
// address) AND to TRAINER_NOTIFICATION_EMAIL, the address that already gets
// questionnaire submissions, when that's set to something different.
export function bookingNoticeRecipients(): string[] {
  const trainer = process.env.TRAINER_NOTIFICATION_EMAIL?.trim();
  const all = [LEGAL.contactEmail, ...(trainer ? [trainer] : [])];
  return [...new Set(all.map((e) => e.toLowerCase()))];
}

/** Best-effort: a failed heads-up to Richard is logged, never surfaced as a
 * client-facing failure and never allowed to throw into the booking flow. */
export async function notifyOwnerOfBooking(opts: Parameters<typeof ownerBookingNoticeHtml>[0]): Promise<void> {
  // Names come from a public form: no line breaks in a header.
  const subject = `${opts.event === "booked" ? "New booking" : "Cancelled"}: ${opts.label} with ${opts.clientName}`.replace(/[\r\n]+/g, " ");
  const html = ownerBookingNoticeHtml(opts);
  for (const to of bookingNoticeRecipients()) {
    try {
      const result = await sendEmail({ to, subject, html });
      if (!result.success) console.error("[owner-notify] booking notice failed:", result.error);
    } catch (err) {
      console.error("[owner-notify] booking notice threw:", err);
    }
  }
}
