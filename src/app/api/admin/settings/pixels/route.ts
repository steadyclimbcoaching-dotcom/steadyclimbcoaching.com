import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAuthorizedAgencyRequest } from "@/lib/adminAuth";
import { PIXEL_FIELDS, isValidPixelId, type PixelKey } from "@/lib/marketingPixels";
import { savePixelIds } from "@/lib/pixelSettings";

const bodySchema = z.object({
  ids: z.record(z.string(), z.string().max(64)),
});

// Saves the ad-pixel IDs from /admin/settings. Agency-only, like the rest
// of the site-configuration surface. Every non-empty value must match its
// platform's exact ID format — these strings are placed inside inline
// <script> tags on the public site, so anything else is rejected here
// (and filtered again on read).
export async function PUT(req: NextRequest) {
  if (!isAuthorizedAgencyRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid payload" }, { status: 400 });
  }

  const values: Partial<Record<PixelKey, string>> = {};
  const fieldErrors: Partial<Record<PixelKey, string>> = {};
  for (const f of PIXEL_FIELDS) {
    if (!(f.key in parsed.data.ids)) continue;
    const v = parsed.data.ids[f.key].trim();
    if (v && !isValidPixelId(f.key, v)) fieldErrors[f.key] = `Doesn't look like a ${f.label} (e.g. ${f.placeholder}).`;
    values[f.key] = v;
  }
  if (Object.keys(fieldErrors).length > 0) {
    return NextResponse.json({ error: "invalid ids", fieldErrors }, { status: 400 });
  }

  await savePixelIds(values);
  return NextResponse.json({ ok: true });
}
