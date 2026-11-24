import { config } from "dotenv";
import postgres from "postgres";
import { startFakeSendgrid } from "./fakeSendgrid";
import {
  DEFAULT_HERO_CONTENT,
  DEFAULT_PAIN_POINT_CONTENT,
  DEFAULT_GALLERY_CONTENT,
  DEFAULT_TESTIMONIALS_CONTENT,
  DEFAULT_ROI_CALCULATOR_CONTENT,
  DEFAULT_BIO_CONTENT,
  DEFAULT_BOOKING_CONTENT,
  DEFAULT_PRICING_CONTENT,
} from "../src/lib/sectionDefaults"; // relative, not "@/" — guaranteed to
// resolve regardless of whether Playwright's globalSetup transform honors
// tsconfig path aliases; sectionDefaults.ts only imports ./credentials
// (also relative, no imports of its own), so this is safe regardless.

const DEFAULT_BLOCKS: { blockType: string; content: unknown }[] = [
  { blockType: "hero", content: DEFAULT_HERO_CONTENT },
  { blockType: "pain_point", content: DEFAULT_PAIN_POINT_CONTENT },
  { blockType: "gallery", content: DEFAULT_GALLERY_CONTENT },
  { blockType: "testimonials", content: DEFAULT_TESTIMONIALS_CONTENT },
  { blockType: "roi_calculator", content: DEFAULT_ROI_CALCULATOR_CONTENT },
  { blockType: "bio", content: DEFAULT_BIO_CONTENT },
  { blockType: "booking", content: DEFAULT_BOOKING_CONTENT },
  { blockType: "pricing", content: DEFAULT_PRICING_CONTENT },
];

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
        page_blocks,
        notification_failures
      RESTART IDENTITY CASCADE
    `;
    // Two-step sign-in starts fresh each run (admin-mfa.spec.ts sets it up).
    await sql`DELETE FROM integration_settings WHERE key LIKE 'mfa:%' OR key LIKE 'login_fail:%'`;
    for (let dayOfWeek = 0; dayOfWeek < 7; dayOfWeek++) {
      await sql`
        INSERT INTO availability_rules (day_of_week, start_minutes, end_minutes, active)
        VALUES (${dayOfWeek}, 0, ${24 * 60}, true)
      `;
    }
    for (const [index, block] of DEFAULT_BLOCKS.entries()) {
      await sql`
        INSERT INTO page_blocks (block_type, content, sort_order)
        VALUES (${block.blockType}, ${JSON.stringify(block.content)}, ${index})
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
