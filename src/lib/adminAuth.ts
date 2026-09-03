import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { NextRequest } from "next/server";

export const ADMIN_SESSION_COOKIE = "admin_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

function getSessionSecret(): string {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret) {
    throw new Error("ADMIN_SESSION_SECRET is not set");
  }
  return secret;
}

export async function verifyAdminPassword(password: string): Promise<boolean> {
  const hash = process.env.ADMIN_PASSWORD_HASH;
  if (!hash) {
    console.error("[adminAuth] ADMIN_PASSWORD_HASH not configured");
    return false;
  }
  return bcrypt.compare(password, hash);
}

/** Signed, expiring session token — HMAC over an expiry timestamp. */
export function createSessionToken(): string {
  const expires = Date.now() + SESSION_TTL_MS;
  const signature = crypto
    .createHmac("sha256", getSessionSecret())
    .update(String(expires))
    .digest("hex");
  return `${expires}.${signature}`;
}

export function isValidSessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const [expiresStr, signature] = token.split(".");
  if (!expiresStr || !signature) return false;

  const expires = Number(expiresStr);
  if (!Number.isFinite(expires) || expires < Date.now()) return false;

  const expected = crypto
    .createHmac("sha256", getSessionSecret())
    .update(expiresStr)
    .digest("hex");

  try {
    return crypto.timingSafeEqual(
      Buffer.from(expected),
      Buffer.from(signature),
    );
  } catch {
    return false;
  }
}

// proxy.ts's matcher only covers /admin/:path* (page routes) — API routes
// under /api/admin/* (other than login/logout, intentionally public) must
// check the session cookie themselves. Use this instead of duplicating the
// cookie-read + isValidSessionToken call in every route.
export function isAuthorizedAdminRequest(req: NextRequest): boolean {
  return isValidSessionToken(req.cookies.get(ADMIN_SESSION_COOKIE)?.value);
}
