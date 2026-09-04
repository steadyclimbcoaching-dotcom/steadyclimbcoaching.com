import { asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { pageBlocks } from "@/lib/db/schema";

export interface PageBlockRow {
  id: number;
  blockType: string;
  variant: string | null;
  content: unknown;
  visible: boolean;
  sortOrder: number;
}

/** One query for the whole homepage — same reasoning as the old
 * site_sections-based getAllSectionsMap(): the page needs every block
 * anyway, batch it. Also used by the admin content list, which shows
 * hidden blocks too (with a badge), unlike the public page. */
export async function getAllBlocks(): Promise<PageBlockRow[]> {
  return db.select().from(pageBlocks).orderBy(asc(pageBlocks.sortOrder), asc(pageBlocks.id));
}

export async function getBlockById(id: number): Promise<PageBlockRow | null> {
  const rows = await db.select().from(pageBlocks).where(eq(pageBlocks.id, id)).limit(1);
  return rows[0] ?? null;
}
