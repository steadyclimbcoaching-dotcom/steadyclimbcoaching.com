import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { storeRefreshToken } from "@/lib/video/googleMeet";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

function isValidState(state: string | null, secret: string): boolean {
  if (!state) return false;
  const [nonce, signature] = state.split(".");
  if (!nonce || !signature) return false;
  const expected = crypto.createHmac("sha256", secret).update(nonce).digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
}

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const sessionSecret = process.env.ADMIN_SESSION_SECRET;

  if (!sessionSecret || !isValidState(state, sessionSecret)) {
    return NextResponse.json({ error: "invalid or expired state" }, { status: 400 });
  }
  if (!code) {
    return NextResponse.redirect(new URL("/admin?google=error", req.url));
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return NextResponse.json({ error: "Google OAuth client not configured" }, { status: 503 });
  }

  const redirectUri = `${SITE_URL}/api/admin/google/callback`;
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });

  if (!tokenRes.ok) {
    console.error(`[google-oauth] token exchange failed: ${tokenRes.status} ${await tokenRes.text()}`);
    return NextResponse.redirect(new URL("/admin?google=error", req.url));
  }

  const data = (await tokenRes.json()) as { refresh_token?: string };
  if (!data.refresh_token) {
    // Google only returns a refresh_token on first consent (or with
    // prompt=consent, which /connect always sets) — if it's missing here,
    // something about the flow was skipped.
    console.error("[google-oauth] no refresh_token in response — was prompt=consent set?");
    return NextResponse.redirect(new URL("/admin?google=error", req.url));
  }

  await storeRefreshToken(data.refresh_token);
  return NextResponse.redirect(new URL("/admin?google=connected", req.url));
}
