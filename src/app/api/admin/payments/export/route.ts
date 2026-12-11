import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedAdminRequest } from "@/lib/adminAuth";
import { BOOKING_TIMEZONE } from "@/lib/bookingConfig";
import { dateStringInTimeZone } from "@/lib/timezone";
import { listPayments, parsePaymentFilters, paymentsCsv } from "@/lib/payments";

export const dynamic = "force-dynamic";

// Both admin roles: the payments list as a CSV for Richard's accountant,
// with the same filters as the Payments page.
export async function GET(req: NextRequest) {
  if (!isAuthorizedAdminRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const sp = req.nextUrl.searchParams;
  const filters = parsePaymentFilters({
    q: sp.get("q") ?? undefined,
    method: sp.get("method") ?? undefined,
    period: sp.get("period") ?? undefined,
  });
  const now = new Date();
  const { rows } = await listPayments(filters, now);
  const stamp = dateStringInTimeZone(now, BOOKING_TIMEZONE);
  const name = `steady-climb-payments-${filters.period === "all" ? "all" : filters.period.replace("_", "-")}-${stamp}.csv`;
  return new NextResponse(paymentsCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
      // Client names and amounts: never cache.
      "Cache-Control": "no-store",
    },
  });
}
