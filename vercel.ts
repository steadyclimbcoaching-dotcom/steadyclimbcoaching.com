import type { VercelConfig } from "@vercel/config/v1";

export const config: VercelConfig = {
  framework: "nextjs",
  crons: [
    // Abandoned-checkout cleanup (Reliability Patterns, prompt.md). Runs
    // every 15 min now — a booking-linked checkout must be freed back to
    // the calendar within ~40 min of going stale (self-built booking
    // calendar), not once a day like the old Membership-only cadence; the
    // route itself still only touches manual/fallback checkouts >24h old.
    { path: "/api/cron/cleanup-checkouts", schedule: "*/15 * * * *" },
    // Post-strategy-call follow-up email (book your first session). GET,
    // like every Vercel cron (Reliability Pattern #24).
    { path: "/api/cron/call-follow-ups", schedule: "*/15 * * * *" },
  ],
};
