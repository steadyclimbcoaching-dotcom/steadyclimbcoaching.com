import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { pageBlocks } from "@/lib/db/schema";
import { isAuthorizedAgencyRequest } from "@/lib/adminAuth";
import { BLOCK_REGISTRY } from "@/lib/blockRegistry";

const bodySchema = z.object({
  blockType: z.string(),
  sortOrder: z.number().int().optional(),
});

// Creating a new block instance is agency-only (canvas-block-builder design
// doc) — the client role can edit/reorder/hide existing instances but
// never add new ones.
export async function POST(req: NextRequest) {
  if (!isAuthorizedAgencyRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid payload" }, { status: 400 });
  }

  const def = BLOCK_REGISTRY[parsed.data.blockType];
  if (!def) {
    return NextResponse.json({ error: "unknown block type" }, { status: 400 });
  }

  // New instances append after the current highest sortOrder unless a
  // specific position was requested.
  let sortOrder = parsed.data.sortOrder;
  if (sortOrder === undefined) {
    const [maxRow] = await db
      .select({ max: sql<number>`coalesce(max(${pageBlocks.sortOrder}), -1)` })
      .from(pageBlocks);
    sortOrder = (maxRow?.max ?? -1) + 1;
  }

  const [row] = await db
    .insert(pageBlocks)
    .values({ blockType: parsed.data.blockType, content: def.defaultContent, sortOrder })
    .returning();

  return NextResponse.json({ block: row }, { status: 201 });
}
