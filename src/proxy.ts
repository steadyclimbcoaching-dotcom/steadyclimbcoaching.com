import { NextRequest, NextResponse } from "next/server";
import { ADMIN_SESSION_COOKIE, isValidSessionToken } from "@/lib/adminAuth";
import { IS_DEMO } from "@/lib/brand";

// What the public demo's one-click admin can't change: the public pages,
// settings, uploads and sign-in. Bookings, clients, notes, tags, payments
// and availability stay usable, and the sample data resets daily.
const DEMO_LOCKED = [
  "/api/admin/blocks",
  "/api/admin/sections",
  "/api/admin/settings",
  "/api/admin/questionnaire-config",
  "/api/admin/upload-photo",
  "/api/admin/google",
  "/api/admin/login/setup",
  "/api/admin/login/verify",
];

export function isDemoLocked(pathname: string, method: string): boolean {
  if (method === "GET" || method === "HEAD") return false;
  if (pathname === "/api/admin/login") return true;
  return DEMO_LOCKED.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

// Gates the trainer-facing admin dashboard (Admin Dashboard, prompt.md) —
// separate from any future Phase 3 client-portal login, never shared.
// (Proxy always runs on the Node.js runtime — no explicit runtime export
// needed or allowed, unlike the old middleware.ts convention.)
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // API routes check their own session; the proxy only applies the demo's locks.
  if (pathname.startsWith("/api/")) {
    if (IS_DEMO && isDemoLocked(pathname, req.method)) {
      return NextResponse.json({ error: "This is locked in the demo." }, { status: 403 });
    }
    return NextResponse.next();
  }

  if (pathname === "/admin/login" || pathname.startsWith("/api/admin/login")) {
    return NextResponse.next();
  }

  const token = req.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  if (!isValidSessionToken(token)) {
    const loginUrl = new URL("/admin/login", req.url);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};
