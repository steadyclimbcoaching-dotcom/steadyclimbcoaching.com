import { db } from "@/lib/db";
import { availabilityRules, blockedDates } from "@/lib/db/schema";
import { asc } from "drizzle-orm";
import { BOOKING_TIMEZONE } from "@/lib/bookingConfig";
import { getCurrentAdminRole } from "@/lib/adminAuth";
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
    <div className="mx-auto max-w-3xl p-4 md:p-6">
      <h1 className="text-2xl font-semibold tracking-tight text-text-primary">
        Availability
      </h1>
      <p className="mt-2 font-body text-sm text-text-muted">
        All times below are in {timeZoneName} ({BOOKING_TIMEZONE}).
        {/* The env var is only actionable for the agency. */}
        {role === "agency" && (
          <>
            {" "}Set <code>TRAINER_TIMEZONE</code> to change it.
          </>
        )}
      </p>

      <section className="mt-10">
        <h2 className="text-lg font-semibold text-text-primary">
          Weekly hours
        </h2>
        <AvailabilityRulesEditor initialRules={rules} />
      </section>

      <section id="blocked-dates" className="mt-12 scroll-mt-20">
        <h2 className="text-lg font-semibold text-text-primary">
          Blocked dates and times
        </h2>
        <p className="mt-1 font-body text-sm text-text-muted">
          Block a whole day, or untick &ldquo;All day&rdquo; to block just a few hours.
        </p>
        <BlockedDatesEditor initialBlockedDates={blocked} />
      </section>

      <div className="mt-12">
        <VideoCallsCard />
      </div>
    </div>
  );
}
