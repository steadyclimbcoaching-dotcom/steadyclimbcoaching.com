import { redirect } from "next/navigation";
import { AlertTriangle, CheckCircle2, CircleDashed } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import PageHeading from "@/components/admin/PageHeading";
import MfaResetButton from "@/components/admin/MfaResetButton";
import PixelSettingsForm, { type PixelFieldView } from "@/components/admin/PixelSettingsForm";
import { getCurrentAdminRole } from "@/lib/adminAuth";
import { enrollmentStatus } from "@/lib/adminMfa";
import { PIXEL_FIELDS, readPixelIds } from "@/lib/marketingPixels";
import { getStoredPixelIds } from "@/lib/pixelSettings";
import { isGoogleMeetConfigured, isGoogleOAuthClientConfigured } from "@/lib/video/googleMeet";
import { isZoomConfigured } from "@/lib/video/zoom";
import { BRAND } from "@/lib/brand";

export const dynamic = "force-dynamic";

// Cloudflare's documented always-pass test key — must never reach production.
const TURNSTILE_TEST_SITE_KEY = "1x00000000000000000000AA";

type Status = "ok" | "warn" | "missing";

interface IntegrationRow {
  name: string;
  status: Status;
  detail: string;
}

// Status only — never the values. Secrets stay in Vercel's encrypted env
// vars rather than a database form: a leaked admin session or DB dump then
// can't expose payment or email credentials.
async function integrationRows(): Promise<IntegrationRow[]> {
  const env = process.env;
  const stripeKey = env.STRIPE_SECRET_KEY ?? "";
  const trainerEmail = env.TRAINER_NOTIFICATION_EMAIL ?? "";
  const turnstileKey = env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
  const googleConnected = await isGoogleMeetConfigured().catch(() => false);

  // A restricted live key (rk_live_) is live too — the recommended kind.
  const isLiveKey = /^(sk|rk)_live_/.test(stripeKey);

  return [
    {
      name: "Stripe payments",
      status: !stripeKey ? "missing" : isLiveKey ? "ok" : "warn",
      detail: !stripeKey
        ? "STRIPE_SECRET_KEY not set — paid sessions can't be booked."
        : isLiveKey
          ? "Live mode."
          : "Test mode — no real payments are taken. Switch to live keys before launch.",
    },
    {
      name: "Stripe webhook",
      status: env.STRIPE_WEBHOOK_SECRET ? "ok" : "missing",
      detail: env.STRIPE_WEBHOOK_SECRET
        ? "Signing secret set."
        : "STRIPE_WEBHOOK_SECRET not set — paid bookings won't confirm.",
    },
    {
      name: "Email",
      status: env.RESEND_API_KEY ? "ok" : env.SENDGRID_API_KEY ? "warn" : "missing",
      detail: env.RESEND_API_KEY
        ? `Resend${env.SENDGRID_API_KEY ? ", with SendGrid as fallback" : " (no SendGrid fallback)"}.`
        : env.SENDGRID_API_KEY
          ? "SendGrid only — no Resend primary."
          : "No email provider — booking confirmations will fail.",
    },
    {
      name: "Trainer notifications",
      status: !trainerEmail ? "missing" : trainerEmail.endsWith("@example.com") ? "warn" : "ok",
      detail: !trainerEmail
        ? "TRAINER_NOTIFICATION_EMAIL not set."
        : trainerEmail.endsWith("@example.com")
          ? `Still the example.com placeholder — ${BRAND.ownerFirstName} won't get alerts.`
          : "Set. Gets questionnaire submissions and booking notices (booking notices also go to the contact inbox).",
    },
    {
      name: "Spam protection (Turnstile)",
      status: !turnstileKey || !env.TURNSTILE_SECRET_KEY ? "missing" : turnstileKey === TURNSTILE_TEST_SITE_KEY ? "warn" : "ok",
      detail:
        !turnstileKey || !env.TURNSTILE_SECRET_KEY
          ? "Not configured."
          : turnstileKey === TURNSTILE_TEST_SITE_KEY
            ? "Using Cloudflare's always-pass test key — forms are open to bots."
            : "Real widget key.",
    },
    {
      name: "Zoom",
      status: isZoomConfigured() ? "ok" : "missing",
      detail: isZoomConfigured() ? "Connected." : "Not configured — no Zoom links on bookings.",
    },
    {
      name: "Google Meet",
      status: googleConnected ? "ok" : isGoogleOAuthClientConfigured() ? "warn" : "missing",
      detail: googleConnected
        ? "Connected."
        : isGoogleOAuthClientConfigured()
          ? "OAuth client set but not connected — connect it from the dashboard."
          : "Not configured.",
    },
  ];
}

const STATUS_STYLE: Record<Status, { icon: typeof CheckCircle2; className: string; label: string }> = {
  ok: { icon: CheckCircle2, className: "text-primary", label: "OK" },
  warn: { icon: AlertTriangle, className: "text-destructive", label: "Needs attention" },
  missing: { icon: CircleDashed, className: "text-muted-foreground", label: "Not set" },
};

export default async function SettingsPage() {
  // Site configuration is agency-only, like content editing.
  if ((await getCurrentAdminRole()) !== "agency") redirect("/admin");

  const [stored, rows, mfa] = await Promise.all([getStoredPixelIds(), integrationRows(), enrollmentStatus()]);
  const fromEnv = readPixelIds();
  const fields: PixelFieldView[] = PIXEL_FIELDS.map((f) => ({
    key: f.key,
    label: f.label,
    placeholder: f.placeholder,
    help: f.help,
    envName: f.env,
    envValue: fromEnv[f.key] ?? null,
  }));

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 p-4 md:p-6">
      <PageHeading title="Settings" description="Site-wide configuration. Agency access only." />

      <div className="grid gap-6 lg:grid-cols-5 [&>*]:min-w-0">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Marketing pixels</CardTitle>
            <CardDescription>
              Ad-platform tags for measuring campaigns. Each platform switches on when its ID is saved, and none load until
              a visitor accepts the cookie banner. Leave a field empty to turn that platform off.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PixelSettingsForm fields={fields} initial={stored} />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Integrations</CardTitle>
            <CardDescription>
              API keys and secrets are managed in Vercel → Project → Settings → Environment Variables, not here, so they
              never sit in the database. This shows what&rsquo;s configured.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col divide-y">
              {rows.map((r) => {
                const s = STATUS_STYLE[r.status];
                return (
                  <li key={r.name} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                    <s.icon className={`mt-0.5 size-4 shrink-0 ${s.className}`} aria-label={s.label} />
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{r.name}</p>
                      <p className="text-xs text-muted-foreground">{r.detail}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Two-step sign-in</CardTitle>
          <CardDescription>
            Both admin logins need a code from an authenticator app after the password. A login that isn&rsquo;t set up
            yet is taken through setup on its next sign-in.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <ul className="flex flex-col divide-y">
            {([
              ["client", BRAND.ownerFirstName],
              ["agency", "Agency"],
            ] as const).map(([role, label]) => {
              const e = mfa[role];
              return (
                <li key={role} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                  {e ? (
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" aria-label="Set up" />
                  ) : (
                    <CircleDashed className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-label="Not set up" />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{label}</p>
                    <p className="text-xs text-muted-foreground">
                      {e
                        ? `Set up ${new Date(e.enrolledAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} · ${e.backupLeft} backup code${e.backupLeft === 1 ? "" : "s"} left`
                        : "Not set up yet — setup runs on the next sign-in."}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
          {mfa.client && <MfaResetButton />}
          <p className="text-xs text-muted-foreground">
            Lost phone? A backup code works in place of the 6-digit code. If {BRAND.ownerFirstName} has none left, reset that sign-in
            here. The agency&rsquo;s own sign-in is reset from the command line.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
