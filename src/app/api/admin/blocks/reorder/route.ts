import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { pageBlocks } from "@/lib/db/schema";
import { isAuthorizedAdminRequest } from "@/lib/adminAuth";

const bodySchema = z.object({ ids: z.array(z.number().int()).min(1) });

// Reordering is available to both roles (client keeps day-to-day control
// over content ordering) — only add/remove/variant-change are agency-only.
export async function PATCH(req: NextRequest) {
  if (!isAuthorizedAdminRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid payload" }, { status: 400 });
  }

  await db.transaction(async (tx) => {
    for (const [index, id] of parsed.data.ids.entries()) {
      await tx.update(pageBlocks).set({ sortOrder: index }).where(eq(pageBlocks.id, id));
    }
  });

  return NextResponse.json({ success: true });
}
