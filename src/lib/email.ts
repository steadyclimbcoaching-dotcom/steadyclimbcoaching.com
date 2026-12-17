import { Resend } from "resend";
import { BRAND, IS_DEMO, withSenderName } from "@/lib/brand";

// Resend primary, SendGrid real fallback-on-send-failure (Locked Tech
// Decisions + Reliability Patterns, prompt.md). A fallback that's only
// chosen once at config time and never re-attempted on an actual send
// failure isn't a fallback — this tries Resend, and only on a genuine
// failure (not just "no key configured") falls through to SendGrid.
interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
}

interface SendEmailResult {
  success: boolean;
  provider: "resend" | "sendgrid" | "none" | "demo";
  error?: string;
}

async function sendViaResend(input: SendEmailInput): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error("RESEND_API_KEY not configured");

  const resend = new Resend(apiKey);
  const fromAddress = process.env.RESEND_FROM_EMAIL ?? "noreply@example.com";

  const { error } = await resend.emails.send({
    from: withSenderName(fromAddress),
    to: input.to,
    subject: input.subject,
    html: input.html,
  });

  if (error) throw new Error(`Resend send failed: ${error.message}`);
}

async function sendViaSendGrid(input: SendEmailInput): Promise<void> {
  const apiKey = process.env.SENDGRID_API_KEY;
  if (!apiKey) throw new Error("SENDGRID_API_KEY not configured");

  const fromAddress = process.env.SENDGRID_FROM_EMAIL ?? "noreply@example.com";

  // Configurable so e2e tests can point this at a local fake SendGrid
  // server instead of the real API — never set in production.
  const endpoint = process.env.SENDGRID_API_URL ?? "https://api.sendgrid.com/v3/mail/send";
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      personalizations: [{ to: [{ email: input.to }] }],
      from: { email: fromAddress, name: BRAND.name },
      subject: input.subject,
      content: [{ type: "text/html", value: input.html }],
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`SendGrid send failed: ${res.status} ${body}`);
  }
}

/**
 * Sends an email via Resend, falling through to SendGrid on an actual send
 * failure. Never throws — callers (always inside an `after()` block, per
 * Reliability Patterns) get a result they can log/alert on instead of an
 * unhandled rejection killing a background task silently.
 */
export async function sendEmail(
  input: SendEmailInput,
): Promise<SendEmailResult> {
  // The demo never emails anyone: visitors type in made-up (or other
  // people's) addresses, and the sample clients are all @example.com.
  if (IS_DEMO) {
    console.log(`[email] demo site, not sent: "${input.subject}"`);
    return { success: true, provider: "demo" };
  }
  try {
    await sendViaResend(input);
    return { success: true, provider: "resend" };
  } catch (resendError) {
    console.error("[email] Resend failed, falling back to SendGrid:", resendError);

    try {
      await sendViaSendGrid(input);
      return { success: true, provider: "sendgrid" };
    } catch (sendGridError) {
      console.error("[email] SendGrid fallback also failed:", sendGridError);
      return {
        success: false,
        provider: "none",
        error: `Resend: ${(resendError as Error).message}; SendGrid: ${(sendGridError as Error).message}`,
      };
    }
  }
}
