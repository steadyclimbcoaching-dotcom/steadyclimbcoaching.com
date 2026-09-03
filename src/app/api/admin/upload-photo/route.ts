import { NextRequest, NextResponse } from "next/server";
import { put, del } from "@vercel/blob";
import { isAuthorizedAdminRequest } from "@/lib/adminAuth";

const MAX_BYTES = 8 * 1024 * 1024; // 8MB — plenty for a real photo, small enough to keep uploads fast
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

// Admin-only homepage photo upload (site_sections photos, see
// lib/sectionDefaults.ts's `photoUrl` fields). Server-side put() via a
// Route Handler, not the client-direct-to-blob token flow — these are
// small, low-volume admin uploads, not large files needing to bypass a
// body-size limit.
export async function POST(req: NextRequest) {
  if (!isAuthorizedAdminRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "no file provided" }, { status: 400 });
  }
  if (!ALLOWED_TYPES.has(file.type)) {
    return NextResponse.json({ error: "must be a JPEG, PNG, or WebP image" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "image must be under 8MB" }, { status: 400 });
  }

  const slot = form?.get("slot");
  const slotName = typeof slot === "string" && slot ? slot : "photo";
  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  // Unique pathname per upload (not overwriting the same key) — Next.js's
  // image cache keys by URL path, not file content, so reusing a filename
  // would keep serving the old bytes until the cache expires (a real bug
  // hit earlier in this project with the static /public/images files).
  const pathname = `homepage/${slotName}-${Date.now()}.${ext}`;

  const blob = await put(pathname, file, { access: "public" });

  // Best-effort cleanup of the photo this one replaces — never fail the
  // upload itself over a delete failure, the new photo is already live.
  const previousUrl = form?.get("previousUrl");
  if (typeof previousUrl === "string" && previousUrl.includes("blob.vercel-storage.com")) {
    try {
      await del(previousUrl);
    } catch (err) {
      console.error(`[upload-photo] failed to delete previous blob ${previousUrl}:`, err);
    }
  }

  return NextResponse.json({ url: blob.url });
}
