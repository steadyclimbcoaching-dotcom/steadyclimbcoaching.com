import { NextRequest, NextResponse } from "next/server";
import { getAvailableSlots } from "@/lib/availability";
import { isSessionTypeKey } from "@/lib/bookingConfig";

// Public — powers the booking widget's date/time picker (components/Booking.tsx).
export async function GET(req: NextRequest) {
  const type = req.nextUrl.searchParams.get("type") ?? "";
  if (!isSessionTypeKey(type)) {
    return NextResponse.json({ error: "invalid session type" }, { status: 400 });
  }

  const days = await getAvailableSlots(type);
  return NextResponse.json({ days });
}
