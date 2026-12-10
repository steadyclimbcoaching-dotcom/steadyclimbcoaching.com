import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { blockedDates } from "@/lib/db/schema";
import { isAuthorizedAdminRequest } from "@/lib/adminAuth";

// No times = the whole day. Both times = only that range on that date.
const createSchema = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "expected YYYY-MM-DD"),
    startMinutes: z.number().int().min(0).max(1439).optional(),
    endMinutes: z.number().int().min(1).max(1440).optional(),
    reason: z.string().max(200).optional(),
  })
  .refine((v) => (v.startMinutes === undefined) === (v.endMinutes === undefined), {
    message: "give both a start and an end time, or neither",
  })
  .refine((v) => v.startMinutes === undefined || v.startMinutes < v.endMinutes!, {
    message: "start must be before end",
  });

export async function POST(req: NextRequest) {
  if (!isAuthorizedAdminRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "invalid payload" }, { status: 400 });
  }
  const { date, startMinutes, endMinutes, reason } = parsed.data;

  // A second whole-day block on the same date would only be clutter.
  if (startMinutes === undefined) {
    const [existing] = await db
      .select({ id: blockedDates.id })
      .from(blockedDates)
      .where(and(eq(blockedDates.date, date), isNull(blockedDates.startMinutes)))
      .limit(1);
    if (existing) {
      return NextResponse.json({ error: "That whole day is already blocked." }, { status: 409 });
    }
  }

  const [row] = await db
    .insert(blockedDates)
    .values({ date, startMinutes: startMinutes ?? null, endMinutes: endMinutes ?? null, reason: reason ?? null })
    .returning();
  return NextResponse.json({ blockedDate: row }, { status: 201 });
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
