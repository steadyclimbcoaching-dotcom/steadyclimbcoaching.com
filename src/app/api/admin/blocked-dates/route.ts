import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { blockedDates } from "@/lib/db/schema";
import { isAuthorizedAdminRequest } from "@/lib/adminAuth";

const createSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "expected YYYY-MM-DD"),
  reason: z.string().max(200).optional(),
});

export async function POST(req: NextRequest) {
  if (!isAuthorizedAdminRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid payload" }, { status: 400 });
  }

  try {
    const [row] = await db
      .insert(blockedDates)
      .values({ date: parsed.data.date, reason: parsed.data.reason ?? null })
      .returning();
    return NextResponse.json({ blockedDate: row }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "date already blocked" }, { status: 409 });
  }
}

const deleteSchema = z.object({ id: z.number().int().positive() });

export async function DELETE(req: NextRequest) {
  if (!isAuthorizedAdminRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const parsed = deleteSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid payload" }, { status: 400 });
  }

  await db.delete(blockedDates).where(eq(blockedDates.id, parsed.data.id));
  return NextResponse.json({ success: true });
}
