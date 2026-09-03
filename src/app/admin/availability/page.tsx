import Link from "next/link";
import { db } from "@/lib/db";
import { availabilityRules, blockedDates } from "@/lib/db/schema";
import { asc } from "drizzle-orm";
import { BOOKING_TIMEZONE } from "@/lib/bookingConfig";
import AvailabilityRulesEditor from "@/components/admin/AvailabilityRulesEditor";
import BlockedDatesEditor from "@/components/admin/BlockedDatesEditor";

export const dynamic = "force-dynamic";

export default async function AvailabilityAdminPage() {
  const [rules, blocked] = await Promise.all([
    db.select().from(availabilityRules).orderBy(asc(availabilityRules.dayOfWeek), asc(availabilityRules.startMinutes)),
    db.select().from(blockedDates).orderBy(asc(blockedDates.date)),
  ]);

  return (
    <div className="mx-auto max-w-3xl px-6 py-16">
      <Link href="/admin" className="font-body text-sm text-accent underline underline-offset-4">
        ← Back to admin
      </Link>

      <h1 className="mt-4 font-display text-3xl font-extrabold text-text-primary">
        Availability
      </h1>
      <p className="mt-2 font-body text-sm text-text-muted">
        All times below are in {BOOKING_TIMEZONE}. Set{" "}
        <code>TRAINER_TIMEZONE</code> to change it.
      </p>

      <section className="mt-10">
        <h2 className="font-display text-xl font-bold text-text-primary">
          Weekly hours
        </h2>
        <AvailabilityRulesEditor initialRules={rules} />
      </section>

      <section className="mt-16">
        <h2 className="font-display text-xl font-bold text-text-primary">
          Blocked dates
        </h2>
        <BlockedDatesEditor initialBlockedDates={blocked} />
      </section>
    </div>
  );
}
