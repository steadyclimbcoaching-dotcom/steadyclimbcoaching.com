import { NextRequest, NextResponse } from "next/server";
import { IS_DEMO } from "@/lib/brand";
import { ADMIN_SESSION_COOKIE, SESSION_COOKIE_OPTIONS, createSessionToken } from "@/lib/adminAuth";
import { resetDemoIfStale } from "@/lib/demoSeed";

// One-click sign-in for the public demo site only: anyone gets the coach's
// (client-role) admin over sample data. The demo locks what could change
// the public pages or sign-in (see proxy.ts). Everywhere else this 404s.
export async function POST(req: NextRequest) {
  if (!IS_DEMO) return NextResponse.json({ error: "not found" }, { status: 404 });
  await resetDemoIfStale();
  const res = NextResponse.redirect(new URL("/admin", req.url), 303);
  res.cookies.set(ADMIN_SESSION_COOKIE, createSessionToken("client"), SESSION_COOKIE_OPTIONS);
  return res;
}
