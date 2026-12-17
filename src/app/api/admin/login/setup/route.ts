import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { BRAND } from "@/lib/brand";
import { decryptSecret, verifyPending } from "@/lib/mfaCrypto";
import { otpauthUri } from "@/lib/totp";
import { PENDING_COOKIE } from "../pendingCookie";

export const runtime = "nodejs";

const ACCOUNT_LABEL = { client: BRAND.ownerFirstName, agency: "Agency" } as const;

// Setup screen data: the QR code (and the same key as text, for typing in
// by hand) for the secret the password step just generated. Only reachable
// with a valid setup-stage pending cookie, i.e. right after a correct
// password for a login that has no authenticator yet.
export async function GET(req: NextRequest) {
  const pending = verifyPending(req.cookies.get(PENDING_COOKIE)?.value);
  const secret = pending?.stage === "setup" && pending.candidate ? decryptSecret(pending.candidate) : null;
  if (!pending || !secret) {
    return NextResponse.json({ error: "expired" }, { status: 401 });
  }

  const uri = otpauthUri(secret, ACCOUNT_LABEL[pending.role], BRAND.name);
  const qr = await QRCode.toDataURL(uri, { margin: 1, width: 220 });
  return NextResponse.json(
    { qr, secret: secret.match(/.{1,4}/g)!.join(" "), account: `${BRAND.name} (${ACCOUNT_LABEL[pending.role]})` },
    { headers: { "Cache-Control": "no-store" } },
  );
}
