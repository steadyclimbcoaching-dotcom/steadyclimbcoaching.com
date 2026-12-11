import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedAdminRequest } from "@/lib/adminAuth";
import { searchClients } from "@/lib/clientSearch";
import { BOOKING_TIMEZONE } from "@/lib/bookingConfig";

export const dynamic = "force-dynamic";

// Both admin roles: the header search box. Client names and emails, so it
// needs a session and is never cached.
export async function GET(req: NextRequest) {
  if (!isAuthorizedAdminRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const q = req.nextUrl.searchParams.get("q") ?? "";
  const clients = await searchClients(q);
  return NextResponse.json(
    {
      clients: clients.map((c) => ({
        email: c.email,
        name: c.name,
        // Formatted here: the time zone setting is server-only.
        nextSession: c.nextSession
          ? c.nextSession.toLocaleString("en-US", {
              timeZone: BOOKING_TIMEZONE,
              weekday: "short",
              month: "short",
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
            })
          : null,
        bookings: c.bookings,
      })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
