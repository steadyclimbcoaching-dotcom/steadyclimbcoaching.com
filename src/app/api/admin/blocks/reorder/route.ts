import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { pageBlocks } from "@/lib/db/schema";
import { isAuthorizedAgencyRequest } from "@/lib/adminAuth";

const bodySchema = z.object({ ids: z.array(z.number().int()).min(1) });

// Content editing (including reordering) is agency-only — the client role
// has no content-editing capability at all, in the UI or the API.
export async function PATCH(req: NextRequest) {
  if (!isAuthorizedAgencyRequest(req)) {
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
