import Link from "next/link";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BookingsTrendChart, RevenueTrendChart } from "@/components/admin/dashboard/TrendChart";
import type { Overview } from "@/lib/adminMetrics";
import { rate } from "@/lib/adminMetricsMath";
import { fmtPct, fmtWhen } from "@/lib/adminFormat";

// The analysis cards shown on the Insights page (moved off the dashboard,
// which now leads with what's coming up).

export function TrendCard({ overview }: { overview: Overview }) {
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

export function FunnelCard({ overview }: { overview: Overview }) {
  const top = overview.funnel[0].count;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Booking funnel</CardTitle>
        <CardDescription>Where visitors drop off</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {top === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Appears once people visit the site in this period.</p>
        ) : overview.funnel.map((step) => {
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

export function SourcesCard({ overview }: { overview: Overview }) {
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

export function ScheduleCard({ overview, avgLeadDays }: { overview: Overview; avgLeadDays: number | null }) {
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

export function HeatmapCard({ overview }: { overview: Overview }) {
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
                      {/* Every other hour on phones, so the grid fits without scrolling. */}
                      <span className={h % 2 ? "max-sm:hidden" : undefined}>{hourLabel(h)}</span>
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
                        className="h-6 min-w-3 rounded-sm bg-muted sm:min-w-5"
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
