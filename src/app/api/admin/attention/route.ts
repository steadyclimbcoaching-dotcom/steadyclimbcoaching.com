import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedAdminRequest } from "@/lib/adminAuth";
import { getAttentionItems } from "@/lib/attention";

export const dynamic = "force-dynamic";

// Both admin roles: the bell in the admin header. Names and emails, so it
// needs a session and is never cached.
export async function GET(req: NextRequest) {
  if (!isAuthorizedAdminRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const items = await getAttentionItems();
  return NextResponse.json(
    { items: items.map((i) => ({ ...i, at: i.at.toISOString() })) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
