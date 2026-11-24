import crypto from "node:crypto";
import type { MeetingFormat } from "@/lib/meetingFormat";

// Stateless, HMAC-signed magic links for the discovery-call email flow
// (api/booking/request-call → email → confirm-call) — no DB row needed
// until the client actually clicks a time, since the payload itself (who,
// what slot, how they want to meet, when the link stops being valid)
// travels signed inside the URL. Same signing pattern as
// adminAuth.ts's session token and the Google OAuth `state` param.
export interface CallRequestPayload {
  email: string;
  name: string;
  videoProvider: MeetingFormat;
  slot: string; // ISO instant
  exp: number; // unix seconds
}

function getSecret(): string {
  const secret = process.env.BOOKING_LINK_SECRET;
  if (!secret) throw new Error("BOOKING_LINK_SECRET is not set");
  return secret;
}

export function createCallRequestToken(payload: CallRequestPayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = crypto.createHmac("sha256", getSecret()).update(body).digest("hex");
  return `${body}.${signature}`;
}

/** Verifies the signature AND the embedded expiry. Returns null on any
 * failure — invalid signature, tampered payload, or an expired link — the
 * caller doesn't need to distinguish why, just that the link is no longer
 * good. */
export function verifyCallRequestToken(token: string): CallRequestPayload | null {
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;

  let secret: string;
  try {
    secret = getSecret();
  } catch {
    return null;
  }

  const expected = crypto.createHmac("sha256", secret).update(body).digest("hex");
  try {
    if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) return null;
  } catch {
    return null; // length mismatch etc.
  }

  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString()) as CallRequestPayload;
    if (typeof payload.exp !== "number" || Date.now() / 1000 > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}
