import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  CircleDashed,
  DollarSign,
  Eye,
  Handshake,
  MousePointerClick,
  PhoneCall,
  ShoppingCart,
  XCircle,
} from "lucide-react";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import AcknowledgeFailureButton from "@/components/admin/AcknowledgeFailureButton";
import CopyLinkButton from "@/components/admin/CopyLinkButton";
import BookingStatusBadge, { sessionTypeLabel } from "@/components/admin/BookingStatusBadge";
import KpiCard from "@/components/admin/dashboard/KpiCard";
import RangeSelect from "@/components/admin/dashboard/RangeSelect";
import { BookingsTrendChart, RevenueTrendChart } from "@/components/admin/dashboard/TrendChart";
import { isGoogleMeetConfigured, isGoogleOAuthClientConfigured } from "@/lib/video/googleMeet";
import { isZoomConfigured } from "@/lib/video/zoom";
import { BOOKING_TIMEZONE } from "@/lib/bookingConfig";
import { getCurrentAdminRole } from "@/lib/adminAuth";
import {
  getOverview,
  getUnacknowledgedNotificationFailures,
  getUpcomingBookings,
  type Overview,
} from "@/lib/adminMetrics";
import { formatMoney, parseRange, pctChange, rangeBounds, rate, RANGE_OPTIONS } from "@/lib/adminMetricsMath";

export const dynamic = "force-dynamic";

const fmtPct = (v: number | null) => (v === null ? "—" : `${v.toFixed(v < 10 && v > 0 ? 1 : 0)}%`);

function fmtWhen(d: Date | string) {
  return new Date(d).toLocaleString("en-US", {
    timeZone: BOOKING_TIMEZONE,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ google?: string; range?: string }>;
}) {
  const { google: googleParam, range: rangeParam } = await searchParams;
  const rangeKey = parseRange(rangeParam);
  const now = new Date();
  const range = rangeBounds(rangeKey, now);
  const rangeLabel = RANGE_OPTIONS.find((r) => r.key === rangeKey)!.label.toLowerCase();

  const [overview, upcoming, failedNotifications, googleConnected, role] = await Promise.all([
    getOverview(range, now),
    getUpcomingBookings(6),
    getUnacknowledgedNotificationFailures(),
    isGoogleMeetConfigured(),
    getCurrentAdminRole(),
  ]);
  // Richard (client role) sees plain-language status; env var names are
  // only useful to the agency doing the setup.
  const isAgency = role === "agency";
  const notSetUp = "Not set up yet — your web developer handles this.";
  const googleClientConfigured = isGoogleOAuthClientConfigured();
  const zoomConfigured = isZoomConfigured();
  const { current: cur, previous: prev } = overview;

  const booked = cur.paidSessions + cur.strategyCalls;
  const prevBooked = prev.paidSessions + prev.strategyCalls;
  const siteConversion = rate(booked, cur.uniqueVisitors);
  const prevSiteConversion = rate(prevBooked, prev.uniqueVisitors);
  const callConversion = rate(cur.callConverted, cur.callCohort);
  const prevCallConversion = rate(prev.callConverted, prev.callCohort);
  const abandonment = rate(cur.checkoutsExpired, cur.checkoutsCompleted + cur.checkoutsExpired);
  const prevAbandonment = rate(prev.checkoutsExpired, prev.checkoutsCompleted + prev.checkoutsExpired);
  const lostRate = rate(cur.bookingsLost, cur.bookingsCreated);
  const prevLostRate = rate(prev.bookingsLost, prev.bookingsCreated);
  // Change in a rate is shown as relative % change, same as counts.
  const rateChange = (a: number | null, b: number | null) => (a === null || b === null ? undefined : pctChange(a, b));

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 p-4 md:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            How the business is doing, {rangeLabel} compared with the {range.days} days before.
          </p>
        </div>
        <RangeSelect value={rangeKey} />
      </div>

      {googleParam === "connected" && (
        <Card className="border-success/40 bg-success/5 py-3">
          <CardContent className="px-4 text-sm">
            Google Calendar connected — Google Meet links will now be created automatically.
          </CardContent>
        </Card>
      )}
      {googleParam === "error" && (
        <Card className="border-destructive/40 bg-destructive/5 py-3">
          <CardContent className="px-4 text-sm text-destructive">
            Google Calendar connection failed — check server logs and try again.
          </CardContent>
        </Card>
      )}

      {/* A confirmation that failed to send even after the Resend->SendGrid
          fallback — the only place a client who thinks they're booked but
          never got the email would surface, so it goes first. */}
      {failedNotifications.length > 0 && (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="size-4" />
              {failedNotifications.length} notification{failedNotifications.length === 1 ? "" : "s"} failed to send
            </CardTitle>
            <CardDescription>Contact these clients directly — they may not know their booking went through.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col divide-y divide-destructive/20">
            {failedNotifications.map((f) => (
              <div key={f.id} className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="text-sm">
                    {f.context} — <span className="text-muted-foreground">{f.recipientEmail}</span>
                  </p>
                  <p className="mt-1 text-xs break-words text-muted-foreground">{f.errorMessage}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {f.createdAt.toLocaleString()}
                    {f.bookingId ? ` · booking #${f.bookingId}` : ""}
                  </p>
                </div>
                <AcknowledgeFailureButton id={f.id} />
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Business KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Revenue"
          tone={2}
          icon={DollarSign}
          value={formatMoney(cur.revenueCents)}
          change={pctChange(cur.revenueCents, prev.revenueCents)}
          hint={
            cur.paidWithoutAmount > 0
              ? `${cur.paidWithoutAmount} earlier payment${cur.paidWithoutAmount === 1 ? "" : "s"} not counted (no amount recorded)`
              : `${cur.paidCheckouts} payment${cur.paidCheckouts === 1 ? "" : "s"}`
          }
        />
        <KpiCard
          title="Paid sessions booked"
          tone={1}
          icon={CalendarCheck}
          value={String(cur.paidSessions)}
          change={pctChange(cur.paidSessions, prev.paidSessions)}
          hint="vs previous period"
        />
        <KpiCard
          title="Strategy calls booked"
          tone={5}
          icon={PhoneCall}
          value={String(cur.strategyCalls)}
          change={pctChange(cur.strategyCalls, prev.strategyCalls)}
          hint="vs previous period"
        />
        <KpiCard
          title="Call → client"
          tone={3}
          icon={Handshake}
          value={fmtPct(callConversion)}
          change={rateChange(callConversion, prevCallConversion)}
          hint={`${cur.callConverted} of ${cur.callCohort} new callers booked a paid session`}
        />
      </div>

      {/* Website + reliability KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Unique visitors"
          tone={2}
          icon={Eye}
          value={cur.uniqueVisitors.toLocaleString("en-US")}
          change={pctChange(cur.uniqueVisitors, prev.uniqueVisitors)}
          hint="browser sessions"
        />
        <KpiCard
          title="Visitor → booking"
          tone={1}
          icon={MousePointerClick}
          value={fmtPct(siteConversion)}
          change={rateChange(siteConversion, prevSiteConversion)}
          hint={`${booked} booking${booked === 1 ? "" : "s"} from ${cur.uniqueVisitors} visitors`}
        />
        <KpiCard
          title="Checkout abandonment"
          tone={5}
          icon={ShoppingCart}
          value={fmtPct(abandonment)}
          change={rateChange(abandonment, prevAbandonment)}
          goodWhenUp={false}
          hint={`${cur.checkoutsExpired} of ${cur.checkoutsCompleted + cur.checkoutsExpired} checkouts not paid`}
        />
        <KpiCard
          title="Cancelled or expired"
          tone={3}
          icon={XCircle}
          value={fmtPct(lostRate)}
          change={rateChange(lostRate, prevLostRate)}
          goodWhenUp={false}
          hint={`${cur.bookingsLost} of ${cur.bookingsCreated} bookings`}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-3 [&>*]:min-w-0">
        <TrendCard overview={overview} />
        <FunnelCard overview={overview} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3 [&>*]:min-w-0">
        <SourcesCard overview={overview} />
        <ScheduleCard overview={overview} avgLeadDays={cur.avgLeadDays} />
        <HeatmapCard overview={overview} />
      </div>

      <div className="grid gap-4 xl:grid-cols-5 [&>*]:min-w-0">
        <Card className="xl:col-span-3">
          <CardHeader>
            <CardTitle>Upcoming bookings</CardTitle>
            <CardDescription>Next {upcoming.length || ""} on the calendar</CardDescription>
            <CardAction>
              <Button asChild variant="outline" size="sm">
                <Link href="/admin/bookings">
                  View all <ArrowRight />
                </Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            {upcoming.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No upcoming bookings.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Client</TableHead>
                    <TableHead>Session</TableHead>
                    <TableHead>When</TableHead>
                    <TableHead className="text-right">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {upcoming.map((b) => (
                    <TableRow key={b.id}>
                      <TableCell>
                        <p className="font-medium">{b.clientName}</p>
                        <p className="text-xs text-muted-foreground">{b.clientEmail}</p>
                      </TableCell>
                      <TableCell>{sessionTypeLabel(b.sessionType)}</TableCell>
                      <TableCell className="whitespace-nowrap">
                        {fmtWhen(b.scheduledStart)}
                        {b.videoJoinUrl && (
                          <a href={b.videoJoinUrl} className="ml-2 text-xs text-primary underline underline-offset-4">
                            Join
                          </a>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <BookingStatusBadge status={b.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <PrepCard overview={overview} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Video calls</CardTitle>
          <CardDescription>Whether booking confirmations can include a video link.</CardDescription>
          <CardAction>
            <Button asChild variant="outline" size="sm">
              <Link href="/admin/availability">Manage availability</Link>
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <IntegrationStatus
            name="Zoom"
            ok={zoomConfigured}
            detail={
              zoomConfigured
                ? isAgency
                  ? "Connected via Server-to-Server OAuth."
                  : "Connected — Zoom links are added to bookings automatically."
                : isAgency
                  ? "Not configured — set ZOOM_ACCOUNT_ID / ZOOM_CLIENT_ID / ZOOM_CLIENT_SECRET."
                  : notSetUp
            }
          />
          <IntegrationStatus
            name="Google Meet"
            ok={googleConnected}
            detail={
              googleConnected
                ? "Connected — Google Meet links are added to bookings automatically."
                : googleClientConfigured
                  ? isAgency
                    ? "OAuth client configured but not connected yet."
                    : "Ready to connect — use the link below and sign in with Richard's Google account."
                  : isAgency
                    ? "Not configured — set GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET."
                    : notSetUp
            }
            action={
              googleClientConfigured ? (
                <a href="/api/admin/google/connect" className="text-sm text-primary underline underline-offset-4">
                  {googleConnected ? "Reconnect" : "Connect"} Google Calendar
                </a>
              ) : null
            }
          />
        </CardContent>
      </Card>
    </div>
  );
}

function TrendCard({ overview }: { overview: Overview }) {
  const hasBookings = overview.trend.some((p) => p.paidSessions + p.strategyCalls > 0);
  const hasRevenue = overview.trend.some((p) => p.revenue > 0);
  return (
    <Card className="xl:col-span-2">
      <Tabs defaultValue="bookings" className="gap-0">
        <CardHeader>
          <CardTitle>Trend</CardTitle>
          <CardDescription>
            {overview.trend.length > 31 ? "Weekly" : "Daily"}, by the day the booking or payment was made
          </CardDescription>
          <CardAction>
            <TabsList>
              <TabsTrigger value="bookings">Bookings</TabsTrigger>
              <TabsTrigger value="revenue">Revenue</TabsTrigger>
            </TabsList>
          </CardAction>
        </CardHeader>
        <CardContent className="pt-4">
          <TabsContent value="bookings">
            {hasBookings ? <BookingsTrendChart data={overview.trend} /> : <EmptyChart text="No bookings in this period yet." />}
          </TabsContent>
          <TabsContent value="revenue">
            {hasRevenue ? <RevenueTrendChart data={overview.trend} /> : <EmptyChart text="No payments in this period yet." />}
          </TabsContent>
        </CardContent>
      </Tabs>
    </Card>
  );
}

function EmptyChart({ text }: { text: string }) {
  return (
    <div className="flex h-64 items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
      {text}
    </div>
  );
}

function FunnelCard({ overview }: { overview: Overview }) {
  const top = overview.funnel[0].count;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Booking funnel</CardTitle>
        <CardDescription>Where visitors drop off</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {overview.funnel.map((step) => {
          const share = rate(step.count, top);
          const base = step.comparesTo === null ? null : overview.funnel[step.comparesTo];
          const fromPrev = base ? rate(step.count, base.count) : null;
          return (
            <div key={step.label}>
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-sm font-medium">{step.label}</p>
                <p className="text-sm font-semibold tabular-nums">{step.count.toLocaleString("en-US")}</p>
              </div>
              <Progress value={share ?? 0} className="mt-2 h-2" aria-label={`${step.label}: ${fmtPct(share)} of visitors`} />
              <p className="mt-1 text-xs text-muted-foreground">
                {step.hint}
                {base && fromPrev !== null && ` · ${fmtPct(fromPrev)} of "${base.label.toLowerCase()}"`}
              </p>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

function SourcesCard({ overview }: { overview: Overview }) {
  const total = overview.sources.reduce((s, r) => s + r.visitors, 0);
  const top = overview.sources.slice(0, 6);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Traffic sources</CardTitle>
        <CardDescription>Where visitors came from (UTM tag, else referring site)</CardDescription>
      </CardHeader>
      <CardContent>
        {top.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No visits recorded in this period.</p>
        ) : (
          <ul className="flex flex-col gap-4">
            {top.map((s) => {
              const share = rate(s.visitors, total) ?? 0;
              return (
                <li key={s.source}>
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="truncate font-medium">{s.source}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {s.visitors.toLocaleString("en-US")} · {fmtPct(share)}
                    </span>
                  </div>
                  <Progress value={share} className="mt-1.5 h-1.5" aria-label={`${s.source}: ${fmtPct(share)}`} />
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-4 text-xs text-muted-foreground">
          Tip: add <span className="font-mono">?utm_source=instagram</span> to the link in your bio to see Instagram here.
        </p>
      </CardContent>
    </Card>
  );
}

function ScheduleCard({ overview, avgLeadDays }: { overview: Overview; avgLeadDays: number | null }) {
  const { next7, next14, nextOpen, hasRules } = overview.schedule;
  const rows = [
    { label: "Next 7 days", u: next7 },
    { label: "Next 14 days", u: next14 },
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle>Schedule</CardTitle>
        <CardDescription>Booked hours as a share of open hours</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {!hasRules ? (
          <p className="text-sm text-muted-foreground">
            No weekly availability set yet —{" "}
            <Link href="/admin/availability" className="text-primary underline underline-offset-4">
              add your hours
            </Link>
            .
          </p>
        ) : (
          rows.map(({ label, u }) => (
            <div key={label}>
              <div className="flex items-baseline justify-between text-sm">
                <span className="font-medium">{label}</span>
                <span className="font-semibold tabular-nums">{fmtPct(u.utilization)}</span>
              </div>
              <Progress value={u.utilization ?? 0} className="mt-2 h-2" aria-label={`${label} utilization`} />
              <p className="mt-1 text-xs text-muted-foreground">
                {(u.bookedMinutes / 60).toFixed(1)} of {(u.openMinutes / 60).toFixed(1)} open hours booked
              </p>
            </div>
          ))
        )}
        <dl className="grid grid-cols-2 gap-3 border-t pt-4 text-sm">
          <div>
            <dt className="text-xs text-muted-foreground">Next open session</dt>
            <dd className="font-medium">{nextOpen.training ? fmtWhen(nextOpen.training) : "None in 14 days"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Next open call</dt>
            <dd className="font-medium">{nextOpen.call ? fmtWhen(nextOpen.call) : "None in 14 days"}</dd>
          </div>
          <div className="col-span-2">
            <dt className="text-xs text-muted-foreground">Average booking lead time</dt>
            <dd className="font-medium">
              {avgLeadDays === null ? "—" : `${avgLeadDays.toFixed(1)} days between booking and session`}
            </dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  );
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function HeatmapCard({ overview }: { overview: Overview }) {
  const { grid, total } = overview.heatmap;
  const max = Math.max(1, ...grid.flat());
  // Only show the hours that actually have bookings (padded by one) —
  // a 24-column grid is mostly empty at night.
  const used = grid.flatMap((row) => row.map((n, h) => (n > 0 ? h : -1))).filter((h) => h >= 0);
  const first = used.length ? Math.max(0, Math.min(...used) - 1) : 6;
  const last = used.length ? Math.min(23, Math.max(...used) + 1) : 20;
  const hours = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  const hourLabel = (h: number) => (h === 0 ? "12a" : h < 12 ? `${h}a` : h === 12 ? "12p" : `${h - 12}p`);

  return (
    <Card className="lg:col-span-2 xl:col-span-1">
      <CardHeader>
        <CardTitle>Busiest times</CardTitle>
        <CardDescription>Confirmed sessions by start time, last 6 months + upcoming</CardDescription>
      </CardHeader>
      <CardContent>
        {total === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Appears once sessions are booked.</p>
        ) : (
          // `relative` makes this the containing block for the cells'
          // sr-only (absolutely positioned) labels — otherwise they escape the
          // scroll box and widen the whole page.
          <div className="relative overflow-x-auto">
            <table className="w-full border-separate border-spacing-1 text-xs" aria-label="Bookings by weekday and hour">
              <thead>
                <tr>
                  <th />
                  {hours.map((h) => (
                    <th key={h} className="font-normal text-muted-foreground">
                      {hourLabel(h)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {grid.map((row, d) => (
                  <tr key={DAYS[d]}>
                    <th className="pr-1 text-left font-normal text-muted-foreground">{DAYS[d]}</th>
                    {hours.map((h) => (
                      <td
                        key={h}
                        title={`${DAYS[d]} ${hourLabel(h)}: ${row[h]} booking${row[h] === 1 ? "" : "s"}`}
                        className="h-6 min-w-5 rounded-sm bg-muted"
                        style={row[h] ? { background: `color-mix(in oklab, var(--chart-2) ${20 + (row[h] / max) * 80}%, transparent)` } : undefined}
                      >
                        <span className="sr-only">{row[h]}</span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function PrepCard({ overview }: { overview: Overview }) {
  const missing = overview.prep.filter((p) => !p.hasQuestionnaire || !p.waiverSigned);
  return (
    <Card className="xl:col-span-2">
      <CardHeader>
        <CardTitle>Session prep</CardTitle>
        <CardDescription>Paid sessions in the next 14 days</CardDescription>
        <CardAction>
          <Badge variant="outline" className={missing.length ? "border-destructive/40 text-destructive" : ""}>
            {missing.length ? `${missing.length} need attention` : "All set"}
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent>
        {overview.prep.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No paid sessions in the next 14 days.</p>
        ) : (
          <ul className="flex flex-col divide-y">
            {overview.prep.map((p) => (
              <li key={p.bookingId} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{p.clientName}</p>
                  <p className="text-xs text-muted-foreground">{fmtWhen(p.scheduledStart)}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1 text-xs">
                  <PrepFlag ok={p.hasQuestionnaire} label="Questionnaire" />
                  <PrepFlag ok={p.waiverSigned} label="Waiver" />
                  {/* The questionnaire form also signs the waiver, so one link covers both. */}
                  {(!p.hasQuestionnaire || !p.waiverSigned) && (
                    <CopyLinkButton url={p.questionnaireUrl} label="Copy questionnaire link" />
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function PrepFlag({ ok, label }: { ok: boolean; label: string }) {
  const Icon = ok ? CheckCircle2 : CircleDashed;
  return (
    <span className={`inline-flex items-center gap-1 ${ok ? "text-muted-foreground" : "text-destructive"}`}>
      <Icon className="size-3.5" />
      {label} {ok ? "done" : "missing"}
    </span>
  );
}

function IntegrationStatus({
  name,
  ok,
  detail,
  action,
}: {
  name: string;
  ok: boolean;
  detail: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">{name}</p>
        <Badge variant="outline" className={ok ? "border-success/40 bg-success/10 text-success" : "text-muted-foreground"}>
          {ok ? "Connected" : "Not connected"}
        </Badge>
      </div>
      <p className="mt-1 text-sm break-words text-muted-foreground">{detail}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
