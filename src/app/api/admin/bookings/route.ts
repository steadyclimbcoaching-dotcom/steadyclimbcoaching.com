import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAuthorizedAdminRequest } from "@/lib/adminAuth";
import { MEETING_FORMATS } from "@/lib/meetingFormat";
import { createManualBooking } from "@/lib/manualBooking";

const bodySchema = z.object({
  sessionType: z.enum(["discovery_call", "training_session"]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startMinutes: z.number().int().min(0).max(1439),
  durationMinutes: z.number().int().min(15).max(240),
  clientName: z.string().trim().min(1).max(200),
  clientEmail: z.email().max(320),
  meetingFormat: z.enum(MEETING_FORMATS),
  payment: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("offsite"), amountCents: z.number().int().min(1).max(1_000_000) }),
    z.object({ kind: z.literal("unpaid") }),
    z.object({ kind: z.literal("free") }),
  ]),
  emailClient: z.boolean(),
  confirmIssues: z.boolean().default(false),
});

// Both admin roles: adding a booking Richard arranged by phone or in person.
export async function POST(req: NextRequest) {
  if (!isAuthorizedAdminRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Please check the form — something is missing or invalid." }, { status: 400 });
  }
  if (parsed.data.startMinutes + parsed.data.durationMinutes > 1440) {
    return NextResponse.json({ error: "A booking has to end by midnight." }, { status: 400 });
  }

  const result = await createManualBooking(parsed.data);
  if (!result.ok) {
    return NextResponse.json("issues" in result ? { issues: result.issues } : { error: result.error }, {
      status: result.status,
    });
  }
  return NextResponse.json(result);
}
