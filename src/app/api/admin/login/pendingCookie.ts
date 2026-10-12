import { PENDING_TTL_MS } from "@/lib/mfaCrypto";

// The short-lived cookie carried between the password step and the code
// step. Scoped to the login API so no other route ever sees it.
export const PENDING_COOKIE = "admin_mfa_pending";

export const pendingCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict" as const,
  path: "/api/admin/login",
  maxAge: PENDING_TTL_MS / 1000,
};
