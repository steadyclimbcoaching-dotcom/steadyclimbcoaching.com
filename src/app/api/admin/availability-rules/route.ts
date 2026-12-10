import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { availabilityRules } from "@/lib/db/schema";
import { isAuthorizedAdminRequest } from "@/lib/adminAuth";

const createSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  startMinutes: z.number().int().min(0).max(1439),
  endMinutes: z.number().int().min(1).max(1440),
});

export async function POST(req: NextRequest) {
  if (!isAuthorizedAdminRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid payload" }, { status: 400 });
  }
  if (parsed.data.startMinutes >= parsed.data.endMinutes) {
    return NextResponse.json({ error: "start must be before end" }, { status: 400 });
  }

  const [rule] = await db.insert(availabilityRules).values(parsed.data).returning();
  return NextResponse.json({ rule }, { status: 201 });
}

const updateSchema = createSchema.extend({ id: z.number().int().positive() });

// Edits a day's hours in place. Bookings already made are untouched — they
// keep their time even if it now falls outside the new hours.
export async function PATCH(req: NextRequest) {
  if (!isAuthorizedAdminRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const parsed = updateSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid payload" }, { status: 400 });
  }
  const { id, ...values } = parsed.data;
  if (values.startMinutes >= values.endMinutes) {
    return NextResponse.json({ error: "start must be before end" }, { status: 400 });
  }

  const [rule] = await db.update(availabilityRules).set(values).where(eq(availabilityRules.id, id)).returning();
  if (!rule) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ rule });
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

  await db.delete(availabilityRules).where(eq(availabilityRules.id, parsed.data.id));
  return NextResponse.json({ success: true });
}
