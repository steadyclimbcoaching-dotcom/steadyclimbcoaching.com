import { defineConfig, devices } from "@playwright/test";
import { config as loadEnv } from "dotenv";

// Loaded here (not just left to Next's own .env.local auto-load) so the
// dev-only secrets below never need to be hardcoded in this tracked file —
// same values .env.test already holds for the Vitest integration tests.
loadEnv({ path: ".env.test" });

const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  retries: 0,
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // A production build+start rather than `next dev` — Next.js only
    // allows one `next dev` instance per project directory (a lockfile,
    // not per-port), which conflicts with any dev server already running
    // locally. Build+start avoids that entirely and is also closer to what
    // actually runs in production.
    command: `npx next build && npx next start -p ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      // All values come from .env.test (loaded above) — local-only,
      // gitignored, dev-mode placeholders, never real production secrets.
      // Nothing here is hardcoded in this tracked file.
      DATABASE_URL: process.env.DATABASE_URL!,
      ADMIN_PASSWORD_HASH: process.env.ADMIN_PASSWORD_HASH!,
      AGENCY_PASSWORD_HASH: process.env.AGENCY_PASSWORD_HASH!,
      ADMIN_SESSION_SECRET: process.env.ADMIN_SESSION_SECRET!,
      BOOKING_LINK_SECRET: process.env.BOOKING_LINK_SECRET!,
      CRON_SECRET: process.env.CRON_SECRET!,
      NEXT_PUBLIC_SITE_URL: BASE_URL,
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!,
      TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY!,
      TRAINER_NOTIFICATION_EMAIL: process.env.TRAINER_NOTIFICATION_EMAIL!,
      TRAINER_TIMEZONE: process.env.TRAINER_TIMEZONE!,
      // No RESEND_API_KEY — Resend fails fast (no network call) and falls
      // through to this fake SendGrid stand-in (e2e/fakeSendgrid.ts),
      // exercising the real fallback path end-to-end without real
      // credentials.
      SENDGRID_API_KEY: "e2e-fake-key",
      SENDGRID_API_URL: "http://localhost:3101/v3/mail/send",
      // Fake, format-valid pixel IDs so the consent gate has something to
      // gate (e2e/marketing-consent.spec.ts aborts every vendor request).
      NEXT_PUBLIC_GTM_ID: "GTM-E2ETEST",
      NEXT_PUBLIC_META_PIXEL_ID: "1000000000000001",
      NEXT_PUBLIC_MS_UET_TAG_ID: "100000001",
      NEXT_PUBLIC_MS_CLARITY_ID: "e2etest01",
      NEXT_PUBLIC_X_PIXEL_ID: "e2etst",
      NEXT_PUBLIC_TIKTOK_PIXEL_ID: "E2ETEST0000000001",
    },
  },
});
