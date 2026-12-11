import { desc, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { bookings } from "@/lib/db/schema";
import { BOOKING_TIMEZONE, getSessionTypes } from "@/lib/bookingConfig";
import { getPricingConfig } from "@/lib/pricing";
import { dateStringInTimeZone } from "@/lib/timezone";
import { isZoomConfigured } from "@/lib/video/zoom";
import { isGoogleMeetConfigured } from "@/lib/video/googleMeet";
import AddBookingSheet, { type AddBookingSheetProps } from "./AddBookingSheet";

type DataProps = Omit<AddBookingSheetProps, "size" | "defaultClient" | "defaultDate" | "open" | "onOpenChange">;

/** Everything the add-booking form needs to pre-fill, built on the server. */
export async function getAddBookingData(): Promise<DataProps> {
  const [sessionTypes, pricing, googleConnected, clients] = await Promise.all([
    getSessionTypes(),
    getPricingConfig(),
    isGoogleMeetConfigured(),
    // Everyone who's booked before, with the name they last used: the form
    // suggests them as Richard types.
    db
      .selectDistinctOn([sql`lower(${bookings.clientEmail})`], {
        email: sql<string>`lower(${bookings.clientEmail})`,
        name: bookings.clientName,
      })
      .from(bookings)
      .orderBy(sql`lower(${bookings.clientEmail})`, desc(bookings.createdAt))
      .limit(1000),
  ]);
  return {
    today: dateStringInTimeZone(new Date(), BOOKING_TIMEZONE),
    timeZoneLabel:
      new Intl.DateTimeFormat("en-US", { timeZone: BOOKING_TIMEZONE, timeZoneName: "longGeneric" })
        .formatToParts(new Date())
        .find((p) => p.type === "timeZoneName")?.value ?? BOOKING_TIMEZONE,
    sessionTypes: {
      training_session: { label: sessionTypes.training_session.label, durationMinutes: sessionTypes.training_session.durationMinutes },
      discovery_call: { label: sessionTypes.discovery_call.label, durationMinutes: sessionTypes.discovery_call.durationMinutes },
    },
    sessionPriceCents: pricing.amountCents,
    videoOptions: { zoom: isZoomConfigured(), google_meet: googleConnected },
    clients: clients.sort((a, b) => a.name.localeCompare(b.name)),
  };
}

/** Server half of "Add booking": its own button that opens the form. */
export default async function AddBookingButton({
  defaultClient,
  size = "sm",
}: {
  defaultClient?: { name: string; email: string };
  size?: "sm" | "default";
}) {
  return <AddBookingSheet size={size} defaultClient={defaultClient} {...await getAddBookingData()} />;
}
