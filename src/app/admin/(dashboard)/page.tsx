import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  CircleDashed,
  DollarSign,
  Handshake,
  PhoneCall,
  Video,
} from "lucide-react";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import AcknowledgeFailureButton from "@/components/admin/AcknowledgeFailureButton";
import CopyLinkButton from "@/components/admin/CopyLinkButton";
import BookingStatusBadge, { sessionTypeLabel } from "@/components/admin/BookingStatusBadge";
import KpiCard from "@/components/admin/dashboard/KpiCard";
import RangeSelect from "@/components/admin/dashboard/RangeSelect";
import { isGoogleMeetConfigured, isGoogleOAuthClientConfigured } from "@/lib/video/googleMeet";
import { isZoomConfigured } from "@/lib/video/zoom";
import { getCurrentAdminRole } from "@/lib/adminAuth";
import {
  getOverview,
  getUnacknowledgedNotificationFailures,
  getUpcomingBookings,
  type PrepItem,
} from "@/lib/adminMetrics";
import { formatMoney, parseRange, pctChange, rangeBounds, rate, RANGE_OPTIONS } from "@/lib/adminMetricsMath";
import { dayKey, dayLabel, fmtPct, fmtTime } from "@/lib/adminFormat";

export const dynamic = "force-dynamic";

// Richard's daily page: what's coming up and whether clients are ready,
// then four headline numbers. The deeper analysis lives on /admin/insights.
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
    getUpcomingBookings(10),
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

  const callConversion = rate(cur.callConverted, cur.callCohort);
  const prevCallConversion = rate(prev.callConverted, prev.callCohort);
  // Change in a rate is shown as relative % change, same as counts.
  const rateChange = (a: number | null, b: number | null) => (a === null || b === null ? undefined : pctChange(a, b));

  const prepById = new Map(overview.prep.map((p) => [p.bookingId, p]));
  const todayCount = upcoming.filter((b) => dayKey(b.scheduledStart) === dayKey(now)).length;
  const needPrep = overview.prep.filter((p) => !p.hasQuestionnaire || !p.waiverSigned);

  // Group the upcoming list by calendar day ("Today", "Tomorrow", "Wed, Dec 9").
  const days: { label: string; items: typeof upcoming }[] = [];
  for (const b of upcoming) {
    const label = dayLabel(b.scheduledStart, now);
    const last = days[days.length - 1];
    if (last && last.label === label) last.items.push(b);
    else days.push({ label, items: [b] });
  }

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          {todayCount === 0
            ? "Nothing booked for today."
            : `${todayCount} booking${todayCount === 1 ? "" : "s"} today.`}
          {needPrep.length > 0 &&
            ` ${needPrep.length} upcoming client${needPrep.length === 1 ? " hasn't" : "s haven't"} finished their questionnaire.`}
        </p>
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

      <Card>
        <CardHeader>
          <CardTitle>Coming up</CardTitle>
          <CardDescription>Your next {upcoming.length || ""} bookings, and whether each client is ready</CardDescription>
          <CardAction>
            <Button asChild variant="outline" size="sm">
              <Link href="/admin/bookings">
                All bookings <ArrowRight />
              </Link>
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>
          {upcoming.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No upcoming bookings.{" "}
              <Link href="/admin/availability" className="text-primary underline underline-offset-4">
                Check your availability
              </Link>
            </p>
          ) : (
            <div className="flex flex-col gap-5">
              {days.map((day) => (
                <section key={day.label} aria-label={day.label}>
                  <h3 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{day.label}</h3>
                  <ul className="flex flex-col divide-y rounded-lg border">
                    {day.items.map((b) => (
                      <UpcomingRow key={b.id} booking={b} prep={prepById.get(b.id)} />
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">How it&apos;s going</h2>
          <p className="text-sm text-muted-foreground">
            {rangeLabel[0].toUpperCase() + rangeLabel.slice(1)}, compared with the {range.days} days before.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <RangeSelect value={rangeKey} />
          <Button asChild variant="outline" size="sm">
            <Link href={`/admin/insights?range=${rangeKey}`}>
              More insights <ArrowRight />
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Revenue"
          tone={2}
          icon={DollarSign}
          spark={overview.trend.map((p) => p.revenue)}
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
          spark={overview.trend.map((p) => p.paidSessions)}
          value={String(cur.paidSessions)}
          change={pctChange(cur.paidSessions, prev.paidSessions)}
          hint="vs previous period"
        />
        <KpiCard
          title="Strategy calls booked"
          tone={5}
          icon={PhoneCall}
          spark={overview.trend.map((p) => p.strategyCalls)}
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

type UpcomingBooking = Awaited<ReturnType<typeof getUpcomingBookings>>[number];

function UpcomingRow({ booking: b, prep }: { booking: UpcomingBooking; prep?: PrepItem }) {
  const notReady = prep && (!prep.hasQuestionnaire || !prep.waiverSigned);
  return (
    <li className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <p className="w-18 shrink-0 pt-0.5 text-sm font-semibold whitespace-nowrap tabular-nums">{fmtTime(b.scheduledStart)}</p>
        <div className="min-w-0">
          <p className="truncate font-medium">{b.clientName}</p>
          <p className="truncate text-xs text-muted-foreground" title={b.clientEmail}>
            {sessionTypeLabel(b.sessionType)} · {b.clientEmail}
          </p>
          {prep && (
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <PrepFlag ok={prep.hasQuestionnaire} label="Questionnaire" />
              <PrepFlag ok={prep.waiverSigned} label="Waiver" />
            </div>
          )}
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2 pl-21 sm:pl-0">
        {b.status !== "confirmed" && <BookingStatusBadge status={b.status} />}
        {/* The questionnaire form also signs the waiver, so one link covers both. */}
        {notReady && <CopyLinkButton url={prep.questionnaireUrl} label="Copy questionnaire link" />}
        {b.videoJoinUrl && (
          <Button asChild size="sm" variant="outline">
            <a href={b.videoJoinUrl}>
              <Video /> Join
            </a>
          </Button>
        )}
      </div>
    </li>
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
