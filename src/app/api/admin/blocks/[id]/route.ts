import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { pageBlocks } from "@/lib/db/schema";
import { isAuthorizedAdminRequest, isAuthorizedAgencyRequest } from "@/lib/adminAuth";
import { zodSchemaForBlock } from "@/lib/blockRegistry";

const bodySchema = z.object({
  content: z.record(z.string(), z.unknown()).optional(),
  visible: z.boolean().optional(),
  variant: z.string().nullable().optional(),
});

// Content and visibility are editable by both roles; changing the variant
// is agency-only (it's a layout/design decision, not content) — see the
// canvas-block-builder design doc's role split.
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isAuthorizedAdminRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const idNum = Number(id);
  if (!Number.isInteger(idNum)) {
    return NextResponse.json({ error: "invalid id" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid payload" }, { status: 400 });
  }
  const { content, visible, variant } = parsed.data;

  if (variant !== undefined && !isAuthorizedAgencyRequest(req)) {
    return NextResponse.json({ error: "agency role required to change variant" }, { status: 403 });
  }

  const [existing] = await db.select().from(pageBlocks).where(eq(pageBlocks.id, idNum)).limit(1);
  if (!existing) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  if (content !== undefined) {
    const schema = zodSchemaForBlock(existing.blockType);
    if (schema) {
      const contentParsed = schema.safeParse(content);
      if (!contentParsed.success) {
        return NextResponse.json(
          { error: "invalid content for this block", issues: contentParsed.error.issues },
          { status: 400 },
        );
      }
    }
  }

  const updates: Partial<typeof pageBlocks.$inferInsert> = { updatedAt: new Date() };
  if (content !== undefined) updates.content = content;
  if (visible !== undefined) updates.visible = visible;
  if (variant !== undefined) updates.variant = variant;

  const [row] = await db.update(pageBlocks).set(updates).where(eq(pageBlocks.id, idNum)).returning();
  return NextResponse.json({ block: row });
}

// Removing a block instance is agency-only.
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isAuthorizedAgencyRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const idNum = Number(id);
  if (!Number.isInteger(idNum)) {
    return NextResponse.json({ error: "invalid id" }, { status: 400 });
  }

  const [row] = await db.delete(pageBlocks).where(eq(pageBlocks.id, idNum)).returning();
  if (!row) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  return NextResponse.json({ success: true });
}
