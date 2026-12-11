import { and, asc, count, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { clientTags } from "@/lib/db/schema";

/**
 * Richard's labels for clients. "VIP" is the one the star sets; any
 * others are his own ("Mornings", "Online", "Referral").
 */

export const VIP = "VIP";
export const MAX_TAG_LENGTH = 24;
export const MAX_TAGS_PER_CLIENT = 10;

/** Trimmed, single-spaced, or null if empty or too long. */
export function normalizeTag(raw: string): string | null {
  const t = raw.replace(/\s+/g, " ").trim();
  if (!t || t.length > MAX_TAG_LENGTH) return null;
  // Plain words only: no markup, no formula starters in exports.
  if (!/^[\p{L}\p{N}][\p{L}\p{N} &'+./-]*$/u.test(t)) return null;
  return t.toLowerCase() === VIP.toLowerCase() ? VIP : t;
}

export async function tagsFor(email: string): Promise<string[]> {
  const rows = await db
    .select({ tag: clientTags.tag })
    .from(clientTags)
    .where(eq(clientTags.clientEmail, email.toLowerCase()))
    .orderBy(asc(clientTags.tag));
  return sortTags(rows.map((r) => r.tag));
}

/** VIP first, then A–Z. */
export function sortTags(tags: string[]): string[] {
  return [...tags].sort((a, b) => (a === VIP ? -1 : b === VIP ? 1 : a.localeCompare(b)));
}

/** Every tag in use, with how many clients have it. VIP first. */
export async function allTags(): Promise<{ tag: string; clients: number }[]> {
  const rows = await db
    .select({ tag: clientTags.tag, clients: count() })
    .from(clientTags)
    .groupBy(clientTags.tag)
    .orderBy(asc(clientTags.tag));
  const order = sortTags(rows.map((r) => r.tag));
  return order.map((tag) => ({ tag, clients: Number(rows.find((r) => r.tag === tag)!.clients) }));
}

export class TagError extends Error {}

/** Adds a tag, reusing an existing tag's spelling ("vip" → "VIP"). Returns the client's tags. */
export async function addTag(email: string, raw: string): Promise<string[]> {
  const normalized = normalizeTag(raw);
  if (!normalized) throw new TagError(`Tags are up to ${MAX_TAG_LENGTH} letters, numbers and spaces.`);
  const owner = email.toLowerCase();
  const [existing] = await db
    .select({ tag: clientTags.tag })
    .from(clientTags)
    .where(sql`lower(${clientTags.tag}) = lower(${normalized})`)
    .limit(1);
  const tag = existing?.tag ?? normalized;
  const current = await tagsFor(owner);
  if (current.includes(tag)) return current;
  if (current.length >= MAX_TAGS_PER_CLIENT) throw new TagError(`A client can have up to ${MAX_TAGS_PER_CLIENT} tags.`);
  await db.insert(clientTags).values({ clientEmail: owner, tag }).onConflictDoNothing();
  return tagsFor(owner);
}

export async function removeTag(email: string, tag: string): Promise<string[]> {
  const owner = email.toLowerCase();
  await db.delete(clientTags).where(and(eq(clientTags.clientEmail, owner), eq(clientTags.tag, tag)));
  return tagsFor(owner);
}
