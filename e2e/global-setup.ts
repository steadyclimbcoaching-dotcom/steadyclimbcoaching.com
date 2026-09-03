import { config } from "dotenv";
import postgres from "postgres";
import { startFakeSendgrid } from "./fakeSendgrid";

// Seeds richardparkes_test with an always-open availability window (every
// day, all day) so the discovery-call flow always has a real slot to offer,
// regardless of what day this actually runs, and starts the fake SendGrid
// stand-in the webServer's SENDGRID_API_URL points at (see
// playwright.config.ts + lib/email.ts).
export default async function globalSetup() {
  config({ path: ".env.test" });

  const sql = postgres(process.env.DATABASE_URL!);
  try {
    await sql`
      TRUNCATE TABLE
        bookings,
        checkout_sessions,
        processed_webhook_events,
        availability_rules,
        blocked_dates,
        site_sections,
        notification_failures
      RESTART IDENTITY CASCADE
    `;
    for (let dayOfWeek = 0; dayOfWeek < 7; dayOfWeek++) {
      await sql`
        INSERT INTO availability_rules (day_of_week, start_minutes, end_minutes, active)
        VALUES (${dayOfWeek}, 0, ${24 * 60}, true)
      `;
    }
  } finally {
    await sql.end();
  }

  const fakeSendgrid = await startFakeSendgrid(3101);
  return async () => {
    await new Promise<void>((resolve) => fakeSendgrid.close(() => resolve()));
  };
}
