import { db } from "@/lib/db";
import { availabilityRules, blockedDates } from "@/lib/db/schema";
import { asc } from "drizzle-orm";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BOOKING_TIMEZONE } from "@/lib/bookingConfig";
import { getCurrentAdminRole } from "@/lib/adminAuth";
import PageHeading from "@/components/admin/PageHeading";
import AvailabilityRulesEditor from "@/components/admin/AvailabilityRulesEditor";
import BlockedDatesEditor from "@/components/admin/BlockedDatesEditor";
import VideoCallsCard from "@/components/admin/VideoCallsCard";

export const dynamic = "force-dynamic";

export default async function AvailabilityAdminPage() {
  const [rules, blocked] = await Promise.all([
    db.select().from(availabilityRules).orderBy(asc(availabilityRules.dayOfWeek), asc(availabilityRules.startMinutes)),
    db.select().from(blockedDates).orderBy(asc(blockedDates.date), asc(blockedDates.startMinutes)),
  ]);

  const role = await getCurrentAdminRole();
  // e.g. "Eastern Time" rather than only the IANA id.
  const timeZoneName =
    new Intl.DateTimeFormat("en-US", { timeZone: BOOKING_TIMEZONE, timeZoneName: "longGeneric" })
      .formatToParts(new Date())
      .find((p) => p.type === "timeZoneName")?.value ?? BOOKING_TIMEZONE;

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 p-4 md:p-6">
      <PageHeading
        title="Availability"
        description={`When clients can book you. All times are ${timeZoneName}.${
          // The env var is only actionable for the agency.
          role === "agency" ? ` Set TRAINER_TIMEZONE to change it (now ${BOOKING_TIMEZONE}).` : ""
        }`}
      />

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <Card>
          <CardHeader>
            <CardTitle>Weekly hours</CardTitle>
            <CardDescription>Your regular open hours, repeated every week.</CardDescription>
          </CardHeader>
          <CardContent>
            <AvailabilityRulesEditor initialRules={rules} />
          </CardContent>
        </Card>

        <Card id="blocked-dates" className="scroll-mt-20">
          <CardHeader>
            <CardTitle>Time off</CardTitle>
            <CardDescription>Block a whole day or a few hours. Existing bookings aren&apos;t affected.</CardDescription>
          </CardHeader>
          <CardContent>
            <BlockedDatesEditor initialBlockedDates={blocked} />
          </CardContent>
        </Card>
      </div>

      <VideoCallsCard />
    </div>
  );
}
