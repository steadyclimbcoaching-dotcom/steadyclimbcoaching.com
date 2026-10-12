import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdminPassword, verifyAgencyPassword } from "@/lib/adminAuth";
import { clientIp, isEnrolled, isLockedOut, recordFailure } from "@/lib/adminMfa";
import { encryptSecret, signPending } from "@/lib/mfaCrypto";
import { generateTotpSecret } from "@/lib/totp";
import { PENDING_COOKIE, pendingCookieOptions } from "./pendingCookie";

export const runtime = "nodejs";

const bodySchema = z.object({ password: z.string().min(1) });

// Step 1 of 2: the password. It no longer signs anyone in by itself — a
// right password earns a 5-minute pending cookie, and the session is only
// issued by ./verify once the authenticator code checks out. A login that
// hasn't set up its authenticator yet is sent to setup instead.
export async function POST(req: NextRequest) {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid request" }, { status: 400 });
  }

  const ip = clientIp(req.headers);
  if (await isLockedOut(ip)) {
    return NextResponse.json({ error: "locked" }, { status: 429 });
  }

  const { password } = parsed.data;
  const isAgency = await verifyAgencyPassword(password);
  const isClient = !isAgency && (await verifyAdminPassword(password));
  if (!isAgency && !isClient) {
    await recordFailure(ip);
    return NextResponse.json({ error: "invalid password" }, { status: 401 });
  }

  const role = isAgency ? "agency" : "client";
  const enrolled = await isEnrolled(role);
  const pending = enrolled
    ? signPending({ role, stage: "verify" })
    : signPending({ role, stage: "setup", candidate: encryptSecret(generateTotpSecret()) });

  const res = NextResponse.json({ next: enrolled ? "code" : "setup" });
  res.cookies.set(PENDING_COOKIE, pending, pendingCookieOptions);
  return res;
}
