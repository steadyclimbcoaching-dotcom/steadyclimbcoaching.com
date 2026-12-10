import { and, asc, count, desc, eq, gte, ilike, lt, or, type SQL } from "drizzle-orm";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import PageHeading from "@/components/admin/PageHeading";
import TableFilters from "@/components/admin/TableFilters";
import TablePagination, { parsePage } from "@/components/admin/TablePagination";
import BookingStatusBadge, { sessionTypeLabel } from "@/components/admin/BookingStatusBadge";
import CancelBookingButton from "@/components/admin/CancelBookingButton";
import { db } from "@/lib/db";
import { bookings, checkoutSessions } from "@/lib/db/schema";
import { BOOKING_TIMEZONE } from "@/lib/bookingConfig";
import { formatMoney } from "@/lib/adminMetricsMath";
import { likePattern } from "@/lib/adminQuery";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;
const STATUSES = ["confirmed", "pending_payment", "cancelled", "expired"];
const TYPES = ["training_session", "discovery_call"];

export default async function BookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; type?: string; when?: string; page?: string }>;
}) {
  const sp = await searchParams;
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

  const [rows, [{ total }]] = await Promise.all([
    db
      .select({
        b: bookings,
        amountCents: checkoutSessions.amountCents,
        currency: checkoutSessions.currency,
        refundedAt: checkoutSessions.refundedAt,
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
  ]);

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 p-4 md:p-6">
      <PageHeading title="Bookings" description="Every strategy call and training session, with payment status." />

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
                options: TYPES.map((t) => ({ value: t, label: sessionTypeLabel(t) })),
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
              {rows.map(({ b, amountCents, currency, refundedAt }) => (
                <TableRow key={b.id}>
                  <TableCell className="pl-6 font-mono text-xs text-muted-foreground">{b.id}</TableCell>
                  <TableCell>
                    <p className="font-medium">{b.clientName}</p>
                    <p className="text-xs text-muted-foreground">{b.clientEmail}</p>
                  </TableCell>
                  <TableCell>{sessionTypeLabel(b.sessionType)}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    {b.scheduledStart.toLocaleString("en-US", {
                      timeZone: BOOKING_TIMEZONE,
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                      year: b.scheduledStart.getFullYear() === now.getFullYear() ? undefined : "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </TableCell>
                  <TableCell>
                    {b.videoJoinUrl ? (
                      <a href={b.videoJoinUrl} className="text-primary underline underline-offset-4">
                        Join link
                      </a>
                    ) : (
                      <span className="text-muted-foreground">
                        {b.videoProvider === "in_person"
                          ? "In person"
                          : b.videoProvider === "online"
                            ? "Online — send link"
                            : "—"}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {amountCents != null ? (
                      <>
                        <span className={refundedAt ? "text-muted-foreground line-through" : undefined}>
                          {formatMoney(amountCents, currency ?? "usd")}
                        </span>
                        {refundedAt && <span className="block text-xs text-muted-foreground">Refunded</span>}
                      </>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <BookingStatusBadge status={b.status} />
                  </TableCell>
                  <TableCell className="pr-6 text-right">
                    {/* Past sessions are history: nothing to cancel, though a
                        missed refund can still be issued. */}
                    {(b.scheduledEnd > now || b.status === "cancelled") && (
                      <CancelBookingButton
                        bookingId={b.id}
                        clientName={b.clientName}
                        status={b.status}
                        payment={amountCents != null ? { amountCents, currency: currency ?? "usd", refunded: !!refundedAt } : null}
                      />
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <TablePagination
            page={page}
            pageSize={PAGE_SIZE}
            total={total}
            basePath="/admin/bookings"
            params={{ q: sp.q, status: sp.status, type: sp.type, when: sp.when }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
