import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAuthorizedAgencyRequest } from "@/lib/adminAuth";
import { resetEnrollment } from "@/lib/adminMfa";

export const runtime = "nodejs";

// Agency resets Richard's two-step sign-in (lost phone and no backup codes
// left): his next sign-in goes back through setup. Deliberately client-only
// — the agency's own reset is done from the CLI (see prompt.md), so a stolen
// agency session can't quietly swap out the agency's authenticator.
const bodySchema = z.object({ role: z.literal("client") });

export async function POST(req: NextRequest) {
  if (!isAuthorizedAgencyRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid request" }, { status: 400 });
  }
  await resetEnrollment(parsed.data.role);
  return NextResponse.json({ success: true });
}
