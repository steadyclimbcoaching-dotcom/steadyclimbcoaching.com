import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

// Integration tests run against a dedicated richardparkes_test database
// (see .env.test) — no per-test transaction wrapping (would require
// threading a tx-scoped client through lib/availability.ts and the route
// handlers, which currently import the module-level `db` singleton
// directly). Truncating the handful of tables actually touched by these
// tests before each one is simple and fast at this scale.
export async function truncateTestTables() {
  await db.execute(sql`
    TRUNCATE TABLE
      bookings,
      checkout_sessions,
      processed_webhook_events,
      availability_rules,
      blocked_dates,
      site_sections,
      page_blocks,
      notification_failures,
      funnel_events,
      questionnaire_responses,
      client_notes,
      client_tags
    RESTART IDENTITY CASCADE
  `);
}
