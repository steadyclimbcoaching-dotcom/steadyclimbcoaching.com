import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedAdminRequest } from "@/lib/adminAuth";
import { bookingsCsv, listBookings, parseBookingFilters } from "@/lib/bookingList";
import { csvDate, csvResponse } from "@/lib/csv";

export const dynamic = "force-dynamic";

/** More than the site will ever hold; keeps one request bounded. */
const MAX_ROWS = 10_000;

// Both admin roles: the Bookings list as a CSV, with the page's filters.
export async function GET(req: NextRequest) {
  if (!isAuthorizedAdminRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const sp = req.nextUrl.searchParams;
  const filters = parseBookingFilters({
    q: sp.get("q") ?? undefined,
    status: sp.get("status") ?? undefined,
    type: sp.get("type") ?? undefined,
    when: sp.get("when") ?? undefined,
  });
  const now = new Date();
  const { rows } = await listBookings(filters, now, 1, MAX_ROWS);
  return csvResponse(bookingsCsv(rows), `steady-climb-bookings-${filters.when}-${csvDate(now)}.csv`);
}
