import { fileURLToPath } from "node:url";
import { db } from "@/lib/db";
import { pageBlocks, siteSections } from "@/lib/db/schema";
import { SECTION_DEFS } from "@/lib/sectionContent";

const MIGRATABLE_KEYS = new Set<string>(SECTION_DEFS.map((d) => d.key));

/** One-time, idempotent migration of the 8 fixed homepage sections from
 * site_sections into page_blocks (canvas-block-builder design doc). Safe
 * to re-run: no-ops if page_blocks already has any rows, so a partial
 * failure followed by a re-run can't produce duplicates. pricing_config is
 * left in site_sections untouched — it isn't a page block. */
export async function migrateSectionsToBlocks(): Promise<{ migrated: number; skipped: string }> {
  const existing = await db.select({ id: pageBlocks.id }).from(pageBlocks).limit(1);
  if (existing.length > 0) {
    return { migrated: 0, skipped: "page_blocks already has rows — migration already ran" };
  }

  const rows = await db.select().from(siteSections);
  const toMigrate = rows.filter((r) => MIGRATABLE_KEYS.has(r.key));
  if (toMigrate.length === 0) {
    return { migrated: 0, skipped: "no matching site_sections rows found" };
  }

  await db.insert(pageBlocks).values(
    toMigrate.map((r) => ({
      blockType: r.key,
      variant: null,
      content: r.content,
      visible: r.visible,
      sortOrder: r.sortOrder,
    })),
  );

  return { migrated: toMigrate.length, skipped: "" };
}

// Runnable standalone: npx dotenv -e .env.local -- npx tsx src/scripts/migrateSectionsToBlocks.ts
const isMain = process.argv[1] !== undefined && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  migrateSectionsToBlocks()
    .then((result) => {
      console.log(`[migrate] ${result.migrated} row(s) migrated. ${result.skipped}`);
      process.exit(0);
    })
    .catch((err) => {
      console.error("[migrate] failed:", err);
      process.exit(1);
    });
}
