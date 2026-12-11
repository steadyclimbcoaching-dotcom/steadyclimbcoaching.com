import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedAdminRequest } from "@/lib/adminAuth";
import { clientsCsv, listClients } from "@/lib/clientList";
import { csvDate, csvResponse } from "@/lib/csv";

export const dynamic = "force-dynamic";

/** More than the site will ever hold; keeps one request bounded. */
const MAX_ROWS = 10_000;

// Both admin roles: the Clients list as a CSV, with the page's search,
// filter and sort (so "Gone quiet" exports as a contact list).
/** "gone-quiet", "vip", "mornings-vip"… safe for a file name. */
function label(segment?: string, tag?: string) {
  const slug = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return [segment, tag].filter(Boolean).map((v) => slug(v!)).filter(Boolean).join("-") || "all";
}

export async function GET(req: NextRequest) {
  if (!isAuthorizedAdminRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const sp = req.nextUrl.searchParams;
  const { rows, params } = await listClients(
    {
      q: sp.get("q") ?? undefined,
      segment: sp.get("segment") ?? undefined,
      tag: sp.get("tag") ?? undefined,
      sort: sp.get("sort") ?? undefined,
      dir: sp.get("dir") ?? undefined,
    },
    1,
    MAX_ROWS,
  );
  return csvResponse(clientsCsv(rows), `steady-climb-clients-${label(params.segment, params.tag)}-${csvDate(new Date())}.csv`);
}
