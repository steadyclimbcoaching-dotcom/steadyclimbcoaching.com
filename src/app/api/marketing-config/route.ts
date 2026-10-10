import { NextResponse } from "next/server";
import { getEffectivePixelIds } from "@/lib/pixelSettings";
import { readPixelIds } from "@/lib/marketingPixels";

export const dynamic = "force-dynamic";

// Which ad pixels are switched on, for the consent banner. Read at runtime
// (not baked into pages at build) so IDs saved in /admin/settings take
// effect without a redeploy. Public: pixel IDs end up in the page's HTML
// anyway. Short CDN cache keeps this off the database on busy days.
export async function GET() {
  let ids;
  try {
    ids = await getEffectivePixelIds();
  } catch (err) {
    // DB unreachable — env-configured pixels still work.
    console.error("[marketing-config] falling back to env pixel IDs", err);
    ids = readPixelIds();
  }
  return NextResponse.json(
    { ids },
    { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
  );
}
