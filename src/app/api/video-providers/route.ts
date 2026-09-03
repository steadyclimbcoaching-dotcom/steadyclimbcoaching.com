import { NextResponse } from "next/server";
import { isZoomConfigured } from "@/lib/video/zoom";
import { isGoogleMeetConfigured } from "@/lib/video/googleMeet";

// Public — tells the booking widget which video options to actually offer.
// No secrets in the response, just booleans.
export async function GET() {
  const [zoom, googleMeet] = await Promise.all([
    Promise.resolve(isZoomConfigured()),
    isGoogleMeetConfigured(),
  ]);
  return NextResponse.json({ zoom, googleMeet });
}
