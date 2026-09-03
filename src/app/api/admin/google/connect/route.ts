import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { isAuthorizedAdminRequest } from "@/lib/adminAuth";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
const SCOPE = "https://www.googleapis.com/auth/calendar.events";

// One-time admin consent flow (Google Meet integration) — starts the OAuth
// dance so lib/video/googleMeet.ts can create Calendar events with a Meet
// link on the trainer's behalf. `state` is HMAC-signed (not stored
// server-side) purely as CSRF protection on the callback — it carries no
// data, so there's nothing to look up.
export async function GET(req: NextRequest) {
  if (!isAuthorizedAdminRequest(req)) {
    return NextResponse.redirect(new URL("/admin/login", req.url));
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const sessionSecret = process.env.ADMIN_SESSION_SECRET;
  if (!clientId || !sessionSecret) {
    return NextResponse.json(
      { error: "GOOGLE_CLIENT_ID is not configured" },
      { status: 503 },
    );
  }

  const nonce = crypto.randomBytes(16).toString("hex");
  const state = `${nonce}.${crypto.createHmac("sha256", sessionSecret).update(nonce).digest("hex")}`;

  const redirectUri = `${SITE_URL}/api/admin/google/callback`;
  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", SCOPE);
  authUrl.searchParams.set("access_type", "offline");
  authUrl.searchParams.set("prompt", "consent"); // forces a refresh_token every time, not just on first consent
  authUrl.searchParams.set("state", state);

  return NextResponse.redirect(authUrl.toString());
}
