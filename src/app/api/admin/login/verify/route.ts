import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ADMIN_SESSION_COOKIE, SESSION_COOKIE_OPTIONS, createSessionToken } from "@/lib/adminAuth";
import { clearFailures, clientIp, consumeCode, isLockedOut, recordFailure, saveEnrollment } from "@/lib/adminMfa";
import { decryptSecret, generateBackupCodes, verifyPending } from "@/lib/mfaCrypto";
import { verifyTotp } from "@/lib/totp";
import { PENDING_COOKIE, pendingCookieOptions } from "../pendingCookie";

export const runtime = "nodejs";

const bodySchema = z.object({ code: z.string().trim().min(1).max(20) });

// Step 2 of 2: the authenticator code (or a backup code). This is the only
// place an admin session is issued.
//   verify stage — check the code against the stored enrollment.
//   setup stage  — check it against the candidate secret from the password
//                  step; on success, save the enrollment and hand back the
//                  backup codes (shown once, never retrievable again).
export async function POST(req: NextRequest) {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid request" }, { status: 400 });
  }

  const pending = verifyPending(req.cookies.get(PENDING_COOKIE)?.value);
  if (!pending) {
    return NextResponse.json({ error: "expired" }, { status: 401 });
  }

  const ip = clientIp(req.headers);
  if (await isLockedOut(ip, pending.role)) {
    return NextResponse.json({ error: "locked" }, { status: 429 });
  }

  const { code } = parsed.data;
  let backupCodes: string[] | undefined;

  if (pending.stage === "setup") {
    const secret = decryptSecret(pending.candidate!);
    const step = secret ? verifyTotp(secret, code.replace(/\s/g, ""), Date.now()) : null;
    if (!secret || step === null) {
      await recordFailure(ip, pending.role);
      return NextResponse.json({ error: "invalid code" }, { status: 401 });
    }
    backupCodes = generateBackupCodes();
    await saveEnrollment(pending.role, secret, backupCodes, step);
  } else {
    const result = await consumeCode(pending.role, code);
    if (!result) {
      await recordFailure(ip, pending.role);
      return NextResponse.json({ error: "invalid code" }, { status: 401 });
    }
  }

  await clearFailures(ip, pending.role);
  const res = NextResponse.json({ success: true, role: pending.role, ...(backupCodes ? { backupCodes } : {}) });
  res.cookies.set(ADMIN_SESSION_COOKIE, createSessionToken(pending.role), SESSION_COOKIE_OPTIONS);
  res.cookies.set(PENDING_COOKIE, "", { ...pendingCookieOptions, maxAge: 0 });
  return res;
}
