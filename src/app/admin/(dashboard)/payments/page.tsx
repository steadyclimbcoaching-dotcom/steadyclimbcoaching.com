import Link from "next/link";
import { CreditCard, Download, HandCoins, Undo2, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import PageHeading from "@/components/admin/PageHeading";
import TableFilters from "@/components/admin/TableFilters";
import TablePagination, { parsePage } from "@/components/admin/TablePagination";
import KpiCard from "@/components/admin/dashboard/KpiCard";
import PaymentsChart from "@/components/admin/PaymentsChart";
import { sessionTypeLabel } from "@/components/admin/BookingStatusBadge";
import { BOOKING_TIMEZONE } from "@/lib/bookingConfig";
import { formatMoney, pctChange } from "@/lib/adminMetricsMath";
import {
  METHODS,
  PERIODS,
  listPayments,
  monthlyIncome,
  parsePaymentFilters,
  type PaymentRow,
} from "@/lib/payments";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;

function fmtDate(d: Date | null, now: Date) {
  if (!d) return "—";
  return d.toLocaleDateString("en-US", {
    timeZone: BOOKING_TIMEZONE,
    month: "short",
    day: "numeric",
    year: d.getFullYear() === now.getFullYear() ? undefined : "numeric",
  });
}

const clientHref = (email: string) => `/admin/clients/${encodeURIComponent(email.toLowerCase())}`;

function Method({ r }: { r: PaymentRow }) {
  return r.method === "offsite" ? (
    <Badge variant="outline" className="gap-1">
      <HandCoins className="size-3" /> Off-site
    </Badge>
  ) : (
    <Badge variant="outline" className="gap-1">
      <CreditCard className="size-3" /> Card
    </Badge>
  );
}

function Amount({ r, now, inline }: { r: PaymentRow; now: Date; inline?: boolean }) {
  if (r.amountCents == null) return <span className="text-muted-foreground">—</span>;
  const full = r.refundedCents != null && r.refundedCents >= r.amountCents;
  return (
    <>
      <span className={full ? "text-muted-foreground line-through" : undefined}>
        {formatMoney(r.amountCents, r.currency)}
      </span>
      {r.refundedAt && (
        <span className={`text-xs text-amber-700 dark:text-amber-400 ${inline ? "ml-1.5" : "block"}`}>
          {full ? "Refunded" : `${formatMoney(r.refundedCents ?? 0, r.currency)} refunded`} {fmtDate(r.refundedAt, now)}
        </span>
      )}
    </>
  );
}

function Session({ r, now }: { r: PaymentRow; now: Date }) {
  if (!r.sessionType) return <span className="text-muted-foreground">—</span>;
  return (
    <>
      <span>{sessionTypeLabel(r.sessionType)}</span>
      {r.sessionStart && (
        <span className="block text-xs text-muted-foreground">for {fmtDate(r.sessionStart, now)}</span>
      )}
    </>
  );
}

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; method?: string; period?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const filters = parsePaymentFilters(sp);
  const now = new Date();

  const [{ rows, total, netCents }, months] = await Promise.all([
    listPayments(filters, now, { limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE }),
    monthlyIncome(now, 12),
  ]);

  const thisMonth = months[months.length - 1];
  const lastMonth = months[months.length - 2];
  const net = (m: typeof thisMonth) => m.cardCents + m.offsiteCents;
  const yearTotal = months
    .filter((m) => m.month.startsWith(thisMonth.month.slice(0, 4)))
    .reduce((s, m) => s + net(m), 0);

  const exportParams = new URLSearchParams(
    Object.entries({ q: filters.q, method: filters.method, period: filters.period }).filter(
      ([, v]) => v && v !== "all",
    ) as [string, string][],
  );
  const exportHref = `/api/admin/payments/export${exportParams.size ? `?${exportParams}` : ""}`;
  const filtered = !!filters.q || filters.method !== "all" || filters.period !== "all";

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 p-4 md:p-6">
      <PageHeading title="Payments" description="Every payment in, by card or off-site, with refunds.">
        <Button asChild size="sm" variant="outline">
          {/* A plain link: the browser saves the file the route sends. */}
          <a href={exportHref} download>
            <Download /> Export CSV
          </a>
        </Button>
      </PageHeading>

      {/* Two across even on phones: four short numbers. */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <KpiCard
          title="Income this month"
          icon={Wallet}
          value={formatMoney(net(thisMonth))}
          change={pctChange(net(thisMonth), net(lastMonth))}
          hint="vs last month"
          spark={months.map(net)}
        />
        <KpiCard
          title="By card"
          icon={CreditCard}
          tone={2}
          value={formatMoney(thisMonth.cardCents)}
          change={pctChange(thisMonth.cardCents, lastMonth.cardCents)}
          hint="vs last month"
        />
        <KpiCard
          title="Paid off-site"
          icon={HandCoins}
          tone={1}
          value={formatMoney(thisMonth.offsiteCents)}
          change={pctChange(thisMonth.offsiteCents, lastMonth.offsiteCents)}
          hint="vs last month"
        />
        <KpiCard
          title="Refunds this month"
          icon={Undo2}
          tone={4}
          value={formatMoney(thisMonth.refundedCents)}
          change={pctChange(thisMonth.refundedCents, lastMonth.refundedCents)}
          goodWhenUp={false}
          hint="vs last month"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Income by month</CardTitle>
          <CardDescription>The last 12 months, after refunds.</CardDescription>
          <CardAction className="text-right">
            <p className="text-xs text-muted-foreground">{thisMonth.month.slice(0, 4)} so far</p>
            <p className="text-lg font-semibold tabular-nums">{formatMoney(yearTotal)}</p>
          </CardAction>
        </CardHeader>
        <CardContent>
          <PaymentsChart
            data={months.map((m) => ({ label: m.label, card: m.cardCents / 100, offsite: m.offsiteCents / 100 }))}
          />
        </CardContent>
      </Card>

      <Card className="gap-4">
        <CardHeader className="gap-3">
          <TableFilters
            placeholder="Search name or email"
            filters={[
              { param: "period", label: "Dates", allLabel: "All time", options: [...PERIODS] },
              { param: "method", label: "Methods", options: [...METHODS] },
            ]}
          />
          <p className="text-sm text-muted-foreground">
            {total} payment{total === 1 ? "" : "s"}
            {filtered ? " match" : ""} · <span className="text-foreground tabular-nums">{formatMoney(netCents)}</span>{" "}
            after refunds
          </p>
        </CardHeader>
        <CardContent className="px-0">
          {/* Phones: one card per payment. */}
          <ul className="flex flex-col gap-3 px-4 md:hidden">
            {rows.length === 0 && <li className="py-10 text-center text-sm text-muted-foreground">No payments match.</li>}
            {rows.map((r) => (
              <li key={r.id} className="rounded-lg border p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={clientHref(r.clientEmail)} className="block truncate font-medium hover:underline">
                      {r.clientName ?? r.clientEmail}
                    </Link>
                    <p className="text-xs text-muted-foreground">Paid {fmtDate(r.paidAt, now)}</p>
                  </div>
                  <p className="text-right font-medium tabular-nums">
                    <Amount r={r} now={now} />
                  </p>
                </div>
                <div className="mt-2 flex items-center justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate text-muted-foreground">
                    {r.sessionType ? `${sessionTypeLabel(r.sessionType)} · ${fmtDate(r.sessionStart, now)}` : "—"}
                  </span>
                  <Method r={r} />
                </div>
              </li>
            ))}
          </ul>

          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-6">Paid on</TableHead>
                  <TableHead>Client</TableHead>
                  <TableHead>Session</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead className="pr-6 text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                      No payments match.
                    </TableCell>
                  </TableRow>
                )}
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="pl-6 whitespace-nowrap">{fmtDate(r.paidAt, now)}</TableCell>
                    <TableCell>
                      <Link href={clientHref(r.clientEmail)} className="font-medium hover:underline">
                        {r.clientName ?? r.clientEmail}
                      </Link>
                      {r.clientName && <p className="text-xs text-muted-foreground">{r.clientEmail}</p>}
                    </TableCell>
                    <TableCell>
                      <Session r={r} now={now} />
                    </TableCell>
                    <TableCell>
                      <Method r={r} />
                    </TableCell>
                    <TableCell className="pr-6 text-right tabular-nums">
                      <Amount r={r} now={now} />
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
            basePath="/admin/payments"
            params={{ q: sp.q, method: sp.method, period: sp.period }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
