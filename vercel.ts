import type { VercelConfig } from "@vercel/config/v1";

// No Vercel Cron Jobs: the project is on a Hobby team, which only allows
// once-a-day crons. /api/cron/cleanup-checkouts and /api/cron/call-follow-ups
// are called every 30 minutes by .github/workflows/scheduled-jobs.yml with
// the same Bearer CRON_SECRET header Vercel used to send.
export const config: VercelConfig = {
  framework: "nextjs",
};
