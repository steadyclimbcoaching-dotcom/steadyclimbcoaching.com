import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  ADMIN_SESSION_COOKIE,
  createSessionToken,
  verifyAdminPassword,
  verifyAgencyPassword,
} from "@/lib/adminAuth";

export const runtime = "nodejs";

const bodySchema = z.object({ password: z.string().min(1) });

export async function POST(req: NextRequest) {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid request" }, { status: 400 });
  }

  const { password } = parsed.data;
  const isAgency = await verifyAgencyPassword(password);
  const isClient = !isAgency && (await verifyAdminPassword(password));
  if (!isAgency && !isClient) {
    return NextResponse.json({ error: "invalid password" }, { status: 401 });
  }

  const role = isAgency ? "agency" : "client";
  const res = NextResponse.json({ success: true, role });
  res.cookies.set(ADMIN_SESSION_COOKIE, createSessionToken(role), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
  return res;
}
