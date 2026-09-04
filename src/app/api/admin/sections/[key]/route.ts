import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { siteSections } from "@/lib/db/schema";
import { isAuthorizedAdminRequest, isAuthorizedAgencyRequest } from "@/lib/adminAuth";
import { zodSchemaForPricingConfig } from "@/lib/adminSectionSchemas";

const bodySchema = z.object({
  content: z.record(z.string(), z.unknown()).optional(),
  visible: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

// Upserts a section's content/visibility/order (site_sections) — in
// practice just pricing_config now. Content editing is agency-only — the
// client role has no content-editing capability at all, in the UI or the
// API. `content`'s outer shape is checked loosely by bodySchema above, then
// re-validated against the real per-field schema for this specific key
// (lib/adminSectionSchemas.ts) below — a malformed save (wrong type, or the
// wrong count for an "exactly N" field like Hero's plan steps) is rejected
// here instead of reaching the DB and silently breaking the public page
// render.
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ key: string }> },
) {
  if (!isAuthorizedAgencyRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { key } = await params;
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid payload" }, { status: 400 });
  }
  const { content, visible, sortOrder } = parsed.data;

  if (content !== undefined) {
    const sectionSchema = key === "pricing_config" ? zodSchemaForPricingConfig() : null;
    if (sectionSchema) {
      const contentParsed = sectionSchema.safeParse(content);
      if (!contentParsed.success) {
        return NextResponse.json(
          { error: "invalid content for this section", issues: contentParsed.error.issues },
          { status: 400 },
        );
      }
    }
  }

  const existing = await db
    .select()
    .from(siteSections)
    .where(eq(siteSections.key, key))
    .limit(1);

  if (existing.length === 0) {
    if (content === undefined) {
      return NextResponse.json(
        { error: "content is required when creating a section for the first time" },
        { status: 400 },
      );
    }
    const [row] = await db
      .insert(siteSections)
      .values({
        key,
        content,
        visible: visible ?? true,
        sortOrder: sortOrder ?? 0,
      })
      .returning();
    return NextResponse.json({ section: row }, { status: 201 });
  }

  const updates: Partial<typeof siteSections.$inferInsert> = { updatedAt: new Date() };
  if (content !== undefined) updates.content = content;
  if (visible !== undefined) updates.visible = visible;
  if (sortOrder !== undefined) updates.sortOrder = sortOrder;

  const [row] = await db
    .update(siteSections)
    .set(updates)
    .where(eq(siteSections.key, key))
    .returning();

  return NextResponse.json({ section: row });
}

const swapSchema = z.object({ direction: z.enum(["up", "down"]) });

// Reorders a section relative to its neighbor by swapping sortOrder values
// — simpler and safer than renumbering the whole list from the client.
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ key: string }> },
) {
  if (!isAuthorizedAdminRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { key } = await params;
  const parsed = swapSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid payload" }, { status: 400 });
  }

  const current = await db.select().from(siteSections).where(eq(siteSections.key, key)).limit(1);
  if (current.length === 0) {
    return NextResponse.json({ error: "section has no row yet — open its editor and save once first" }, { status: 404 });
  }

  const neighbor = await db
    .select()
    .from(siteSections)
    .where(
      parsed.data.direction === "up"
        ? sql`${siteSections.sortOrder} < ${current[0].sortOrder}`
        : sql`${siteSections.sortOrder} > ${current[0].sortOrder}`,
    )
    .orderBy(parsed.data.direction === "up" ? sql`${siteSections.sortOrder} desc` : sql`${siteSections.sortOrder} asc`)
    .limit(1);

  if (neighbor.length === 0) {
    return NextResponse.json({ success: true }); // already at the edge — no-op
  }

  await db.transaction(async (tx) => {
    await tx
      .update(siteSections)
      .set({ sortOrder: neighbor[0].sortOrder })
      .where(eq(siteSections.key, current[0].key));
    await tx
      .update(siteSections)
      .set({ sortOrder: current[0].sortOrder })
      .where(eq(siteSections.key, neighbor[0].key));
  });

  return NextResponse.json({ success: true });
}
