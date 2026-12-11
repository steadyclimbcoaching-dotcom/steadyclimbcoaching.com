import { and, asc, count, desc, eq, gte, ilike, lt, or, type SQL } from "drizzle-orm";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import PageHeading from "@/components/admin/PageHeading";
import TableFilters from "@/components/admin/TableFilters";
import TablePagination, { parsePage } from "@/components/admin/TablePagination";
import BookingStatusBadge, { sessionTypeLabel } from "@/components/admin/BookingStatusBadge";
import CancelBookingButton from "@/components/admin/CancelBookingButton";
import MarkPaidButton from "@/components/admin/MarkPaidButton";
import AddBookingButton from "@/components/admin/AddBookingButton";
import BookingsViewToggle from "@/components/admin/BookingsViewToggle";
import CalendarView, { parseMonth } from "./CalendarView";
import { dateStringInTimeZone } from "@/lib/timezone";
import { getPricingConfig } from "@/lib/pricing";
import { db } from "@/lib/db";
import { bookings, checkoutSessions } from "@/lib/db/schema";
import { BOOKING_TIMEZONE } from "@/lib/bookingConfig";
import { formatMoney } from "@/lib/adminMetricsMath";
import { likePattern } from "@/lib/adminQuery";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;
const STATUSES = ["confirmed", "pending_payment", "cancelled", "expired"];
const TYPES = ["training_session", "discovery_call"];

type Row = {
  b: typeof bookings.$inferSelect;
  amountCents: number | null;
  currency: string | null;
  refundedAt: Date | null;
  paymentKind: string | null;
};

function formatWhen(start: Date, now: Date) {
  return start.toLocaleString("en-US", {
    timeZone: BOOKING_TIMEZONE,
    weekday: "short",
    month: "short",
    day: "numeric",
    year: start.getFullYear() === now.getFullYear() ? undefined : "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function Video({ b }: { b: Row["b"] }) {
  if (b.videoJoinUrl) {
    return (
      <a href={b.videoJoinUrl} className="text-primary underline underline-offset-4">
        Join link
      </a>
    );
  }
  return (
    <span className="text-muted-foreground">
      {b.videoProvider === "in_person" ? "In person" : b.videoProvider === "online" ? "Online — send link" : "—"}
    </span>
  );
}

function Paid({ b, amountCents, currency, refundedAt, paymentKind, inline }: Row & { inline?: boolean }) {
  if (amountCents == null) {
    // Bookings Richard added himself say how they stand.
    if (b.manualPayment === "unpaid" && b.status !== "cancelled") {
      return <span className="text-amber-600 dark:text-amber-500">Unpaid</span>;
    }
    if (b.manualPayment === "free") return <span className="text-muted-foreground">Free</span>;
    return <span className="text-muted-foreground">—</span>;
  }
  const note = refundedAt ? "Refunded" : paymentKind === "offsite" ? "Off-site" : null;
  return (
    <>
      <span className={refundedAt ? "text-muted-foreground line-through" : undefined}>
        {formatMoney(amountCents, currency ?? "usd")}
      </span>
      {note && <span className={`text-xs text-muted-foreground ${inline ? "ml-1.5" : "block"}`}>{note}</span>}
    </>
  );
}

// Past sessions are history: nothing to cancel, though a missed refund can
// still be issued.
function Actions({ b, amountCents, currency, refundedAt, paymentKind, now, priceCents }: Row & { now: Date; priceCents: number }) {
  // Money often comes in after the session, so "Mark paid" stays on past
  // bookings too.
  const markPaid = b.manualPayment === "unpaid" && b.status === "confirmed" && amountCents == null;
  const cancel = b.scheduledEnd > now || b.status === "cancelled";
  if (!markPaid && !cancel) return null;
  return (
    <div className="inline-flex items-center gap-1">
      {markPaid && <MarkPaidButton bookingId={b.id} clientName={b.clientName} defaultAmountCents={priceCents} />}
      {cancel && (
        <CancelBookingButton
          bookingId={b.id}
          clientName={b.clientName}
          status={b.status}
          startsAt={b.scheduledStart.toISOString()}
          payment={
            amountCents != null
              ? { amountCents, currency: currency ?? "usd", refunded: !!refundedAt, offsite: paymentKind === "offsite" }
              : null
          }
        />
      )}
    </div>
  );
}

export default async function BookingsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    status?: string;
    type?: string;
    when?: string;
    page?: string;
    view?: string;
    month?: string;
  }>;
}) {
  const sp = await searchParams;

  if (sp.view === "calendar") {
    const month = parseMonth(sp.month, dateStringInTimeZone(new Date(), BOOKING_TIMEZONE));
    return (
      <div className="mx-auto flex max-w-7xl flex-col gap-6 p-4 md:p-6">
        <PageHeading title="Bookings" description="Your sessions and time off, month by month.">
          <div className="flex items-center gap-2">
            <BookingsViewToggle view="calendar" />
            <AddBookingButton />
          </div>
        </PageHeading>
        <CalendarView month={month} />
      </div>
    );
  }

  const page = parsePage(sp.page);
  const when = sp.when === "past" ? "past" : sp.when === "any" ? "any" : "upcoming";
  const now = new Date();

  const conditions: SQL[] = [];
  if (sp.q) {
    const p = likePattern(sp.q);
    conditions.push(or(ilike(bookings.clientName, p), ilike(bookings.clientEmail, p))!);
  }
  if (sp.status && STATUSES.includes(sp.status)) conditions.push(eq(bookings.status, sp.status));
  if (sp.type && TYPES.includes(sp.type)) conditions.push(eq(bookings.sessionType, sp.type));
  if (when === "upcoming") conditions.push(gte(bookings.scheduledStart, now));
  if (when === "past") conditions.push(lt(bookings.scheduledStart, now));
  const where = conditions.length ? and(...conditions) : undefined;

  const [rows, [{ total }], pricing] = await Promise.all([
    db
      .select({
        b: bookings,
        amountCents: checkoutSessions.amountCents,
        currency: checkoutSessions.currency,
        refundedAt: checkoutSessions.refundedAt,
        paymentKind: checkoutSessions.kind,
      })
      .from(bookings)
      .leftJoin(
        checkoutSessions,
        and(eq(checkoutSessions.bookingId, bookings.id), eq(checkoutSessions.status, "completed")),
      )
      .where(where)
      // Upcoming reads soonest-first; history reads most-recent-first.
      .orderBy(when === "upcoming" ? asc(bookings.scheduledStart) : desc(bookings.scheduledStart), desc(bookings.id))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
    db.select({ total: count() }).from(bookings).where(where),
    getPricingConfig(),
  ]);

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 p-4 md:p-6">
      <PageHeading title="Bookings" description="Every strategy call and training session, with payment status.">
        <div className="flex items-center gap-2">
          <BookingsViewToggle view="list" />
          <AddBookingButton />
        </div>
      </PageHeading>

      <Card className="gap-4">
        <CardHeader className="gap-3">
          <TableFilters
            placeholder="Search name or email"
            filters={[
              {
                param: "when",
                label: "Dates",
                allLabel: "Upcoming",
                options: [
                  { value: "past", label: "Past" },
                  { value: "any", label: "All dates" },
                ],
              },
              {
                param: "type",
                label: "Sessions",
                options: TYPES.map((t) => ({
                  value: t,
                  label: sessionTypeLabel(t),
                })),
              },
              {
                param: "status",
                label: "Statuses",
                options: [
                  { value: "confirmed", label: "Confirmed" },
                  { value: "pending_payment", label: "Awaiting payment" },
                  { value: "cancelled", label: "Cancelled" },
                  { value: "expired", label: "Expired" },
                ],
              },
            ]}
          />
        </CardHeader>
        <CardContent className="px-0">
          {/* Phones: one card per booking, so status and Cancel are on screen
              without scrolling a wide table sideways. */}
          <ul className="flex flex-col gap-3 px-4 md:hidden">
            {rows.length === 0 && (
              <li className="py-10 text-center text-sm text-muted-foreground">No bookings match.</li>
            )}
            {rows.map((r) => (
              <li key={r.b.id} className="rounded-lg border p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{r.b.clientName}</p>
                    <p className="truncate text-xs text-muted-foreground">{r.b.clientEmail}</p>
                  </div>
                  <BookingStatusBadge status={r.b.status} />
                </div>
                <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                  <dt className="text-muted-foreground">When</dt>
                  <dd>{formatWhen(r.b.scheduledStart, now)}</dd>
                  <dt className="text-muted-foreground">Session</dt>
                  <dd>{sessionTypeLabel(r.b.sessionType)}</dd>
                  <dt className="text-muted-foreground">Video</dt>
                  <dd>
                    <Video b={r.b} />
                  </dd>
                  <dt className="text-muted-foreground">Paid</dt>
                  <dd className="tabular-nums">
                    <Paid {...r} inline />
                  </dd>
                </dl>
                <div className="mt-2 flex items-center justify-between">
                  <span className="font-mono text-xs text-muted-foreground">#{r.b.id}</span>
                  <div className="-mr-2">
                    <Actions {...r} now={now} priceCents={pricing.amountCents} />
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-6">#</TableHead>
                  <TableHead>Client</TableHead>
                  <TableHead>Session</TableHead>
                  <TableHead>When</TableHead>
                  <TableHead>Video</TableHead>
                  <TableHead className="text-right">Paid</TableHead>
                  <TableHead className="text-right">Status</TableHead>
                  <TableHead className="pr-6 text-right">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                      No bookings match.
                    </TableCell>
                  </TableRow>
                )}
                {rows.map((r) => (
                  <TableRow key={r.b.id}>
                    <TableCell className="pl-6 font-mono text-xs text-muted-foreground">{r.b.id}</TableCell>
                    <TableCell>
                      <p className="font-medium">{r.b.clientName}</p>
                      <p className="text-xs text-muted-foreground">{r.b.clientEmail}</p>
                    </TableCell>
                    <TableCell>{sessionTypeLabel(r.b.sessionType)}</TableCell>
                    <TableCell className="whitespace-nowrap">{formatWhen(r.b.scheduledStart, now)}</TableCell>
                    <TableCell>
                      <Video b={r.b} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      <Paid {...r} />
                    </TableCell>
                    <TableCell className="text-right">
                      <BookingStatusBadge status={r.b.status} />
                    </TableCell>
                    <TableCell className="pr-6 text-right">
                      <Actions {...r} now={now} priceCents={pricing.amountCents} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <TablePagination
            page={page}
            pageSize={PAGE_SIZE}
            total={total}
            basePath="/admin/bookings"
            params={{
              q: sp.q,
              status: sp.status,
              type: sp.type,
              when: sp.when,
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
