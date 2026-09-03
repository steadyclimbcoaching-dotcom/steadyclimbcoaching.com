import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { notificationFailures } from "@/lib/db/schema";
import { isAuthorizedAdminRequest } from "@/lib/adminAuth";

// Marks a failed-notification record as seen — the trainer has read it, not
// that it was resent. Acknowledging doesn't retry the send; the admin
// dashboard's job here is only to make sure a silent double-failure is
// actually seen by a human.
export async function PATCH(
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

  const [row] = await db
    .update(notificationFailures)
    .set({ acknowledgedAt: new Date() })
    .where(eq(notificationFailures.id, idNum))
    .returning();

  if (!row) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  return NextResponse.json({ notificationFailure: row });
}
