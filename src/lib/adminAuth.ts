import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { NextRequest } from "next/server";
import { cookies } from "next/headers";

export const ADMIN_SESSION_COOKIE = "admin_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

export type AdminRole = "client" | "agency";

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

// Agency is a second, higher-privilege credential — same login form; the
// password entered determines which role gets embedded in the session
// (canvas-block-builder design doc's "Agency auth" decision).
export async function verifyAgencyPassword(password: string): Promise<boolean> {
  const hash = process.env.AGENCY_PASSWORD_HASH;
  if (!hash) {
    console.error("[adminAuth] AGENCY_PASSWORD_HASH not configured");
    return false;
  }
  return bcrypt.compare(password, hash);
}

/** Signed, expiring session token — HMAC over "role.expiry". The role is
 * inside the signed payload (not just alongside it), so it can't be
 * tampered with independently of the signature. */
export function createSessionToken(role: AdminRole): string {
  const expires = Date.now() + SESSION_TTL_MS;
  const payload = `${role}.${expires}`;
  const signature = crypto.createHmac("sha256", getSessionSecret()).update(payload).digest("hex");
  return `${payload}.${signature}`;
}

function parseToken(
  token: string | undefined,
): { role: AdminRole; expires: number } | null {
  if (!token) return null;
  const [role, expiresStr, signature] = token.split(".");
  if (role !== "client" && role !== "agency") return null;
  if (!expiresStr || !signature) return null;

  const expires = Number(expiresStr);
  if (!Number.isFinite(expires)) return null;

  const expected = crypto
    .createHmac("sha256", getSessionSecret())
    .update(`${role}.${expiresStr}`)
    .digest("hex");

  try {
    if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) {
      return null;
    }
  } catch {
    return null;
  }

  return { role, expires };
}

export function isValidSessionToken(token: string | undefined): boolean {
  const parsed = parseToken(token);
  return parsed !== null && parsed.expires >= Date.now();
}

/** Returns the session's role, or null if missing/invalid/expired.
 * Existing cookies issued before this change use the old 2-part format
 * ("expires.signature", no role) and will fail to parse here — they'll be
 * redirected to log in again by proxy.ts, same as any other expired
 * session. Given the 12-hour TTL and this being a low-traffic internal
 * tool, that's an acceptable one-time consequence of this deploy, not
 * worth adding legacy-format parsing branches for. */
export function getSessionRole(token: string | undefined): AdminRole | null {
  const parsed = parseToken(token);
  if (!parsed || parsed.expires < Date.now()) return null;
  return parsed.role;
}

// proxy.ts's matcher only covers /admin/:path* (page routes) — API routes
// under /api/admin/* (other than login/logout, intentionally public) must
// check the session cookie themselves. Use this instead of duplicating the
// cookie-read + isValidSessionToken call in every route.
export function isAuthorizedAdminRequest(req: NextRequest): boolean {
  return isValidSessionToken(req.cookies.get(ADMIN_SESSION_COOKIE)?.value);
}

/** Agency-only routes use this instead of isAuthorizedAdminRequest — a
 * valid client session is a valid session, but not an agency one. */
export function isAuthorizedAgencyRequest(req: NextRequest): boolean {
  return getSessionRole(req.cookies.get(ADMIN_SESSION_COOKIE)?.value) === "agency";
}

/** Server Component helper (next/headers, not a route handler's
 * NextRequest) — for admin pages that need to conditionally render
 * agency-only UI. */
export async function getCurrentAdminRole(): Promise<AdminRole | null> {
  const cookieStore = await cookies();
  return getSessionRole(cookieStore.get(ADMIN_SESSION_COOKIE)?.value);
}
