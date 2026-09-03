import { db } from "@/lib/db";
import { siteSections } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

// Admin-configurable homepage sections. Every call site keeps the site's
// current copy as the literal `fallback` argument, so a fresh DB with no
// site_sections rows yet renders byte-identical to before this existed —
// nothing breaks pre-migration, no backfill required.
export interface SectionResult<T> {
  content: T;
  visible: boolean;
}

export async function getSectionContent<T>(
  key: string,
  fallback: T,
): Promise<SectionResult<T>> {
  const rows = await db
    .select()
    .from(siteSections)
    .where(eq(siteSections.key, key))
    .limit(1);
  const row = rows[0];
  if (!row) return { content: fallback, visible: true };
  return { content: row.content as T, visible: row.visible };
}

// The canonical section list + default order for the public homepage and
// the admin content list — sortOrder here is only the fallback used when a
// section has no DB row yet (a fresh row's own sortOrder wins once set).
export const SECTION_DEFS = [
  { key: "hero", label: "Hero" },
  { key: "pain_point", label: "Pain Point" },
  { key: "gallery", label: "Client Transformations" },
  { key: "testimonials", label: "Testimonials" },
  { key: "roi_calculator", label: "ROI Calculator" },
  { key: "bio", label: "Bio" },
  { key: "booking", label: "Booking" },
  { key: "pricing", label: "Pricing" },
] as const;

export type SectionKey = (typeof SECTION_DEFS)[number]["key"];

export interface SectionListRow {
  key: string;
  visible: boolean;
  sortOrder: number;
}

/** Admin listing — every section that has a DB row, keyed for merging with
 * SECTION_DEFS so a section with no row yet still shows up (as visible,
 * default order) rather than silently disappearing from the admin list. */
export async function getAllSectionRows(): Promise<SectionListRow[]> {
  return db
    .select({
      key: siteSections.key,
      visible: siteSections.visible,
      sortOrder: siteSections.sortOrder,
    })
    .from(siteSections);
}

/** One query for the whole homepage, instead of one round trip per
 * section — page.tsx needs every section's content anyway, so batch it. */
export async function getAllSectionsMap(): Promise<
  Map<string, { content: unknown; visible: boolean; sortOrder: number }>
> {
  const rows = await db.select().from(siteSections);
  return new Map(
    rows.map((r) => [r.key, { content: r.content, visible: r.visible, sortOrder: r.sortOrder }]),
  );
}
