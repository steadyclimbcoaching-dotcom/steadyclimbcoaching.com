import { Eye, Info, MousePointerClick, ShoppingCart, XCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import KpiCard from "@/components/admin/dashboard/KpiCard";
import RangeSelect from "@/components/admin/dashboard/RangeSelect";
import {
  FunnelCard,
  HeatmapCard,
  ScheduleCard,
  SourcesCard,
  TrendCard,
} from "@/components/admin/dashboard/InsightCards";
import { getOverview } from "@/lib/adminMetrics";
import { parseRange, pctChange, rangeBounds, rate, RANGE_OPTIONS } from "@/lib/adminMetricsMath";
import { fmtPct } from "@/lib/adminFormat";

export const dynamic = "force-dynamic";

// The analysis that used to fill the dashboard: website numbers, trends,
// the booking funnel, traffic sources, schedule fill and busiest times.
export default async function AdminInsightsPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const { range: rangeParam } = await searchParams;
  const rangeKey = parseRange(rangeParam);
  const now = new Date();
  const range = rangeBounds(rangeKey, now);
  const rangeLabel = RANGE_OPTIONS.find((r) => r.key === rangeKey)!.label.toLowerCase();

  const overview = await getOverview(range, now);
  const { current: cur, previous: prev } = overview;

  const booked = cur.paidSessions + cur.strategyCalls;
  const prevBooked = prev.paidSessions + prev.strategyCalls;
  const siteConversion = rate(booked, cur.uniqueVisitors);
  const prevSiteConversion = rate(prevBooked, prev.uniqueVisitors);
  const abandonment = rate(cur.checkoutsExpired, cur.checkoutsCompleted + cur.checkoutsExpired);
  const prevAbandonment = rate(prev.checkoutsExpired, prev.checkoutsCompleted + prev.checkoutsExpired);
  const lostRate = rate(cur.bookingsLost, cur.bookingsCreated);
  const prevLostRate = rate(prev.bookingsLost, prev.bookingsCreated);
  const rateChange = (a: number | null, b: number | null) => (a === null || b === null ? undefined : pctChange(a, b));

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 p-4 md:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Insights</h1>
          <p className="text-sm text-muted-foreground">
            Website and booking trends, {rangeLabel} compared with the {range.days} days before.
          </p>
        </div>
        <RangeSelect value={rangeKey} />
      </div>

      {/* Percentages swing wildly on a handful of bookings; say so rather
          than let an early 0% or 100% read as a verdict. */}
      {booked < 10 && (
        <Card className="py-3">
          <CardContent className="flex items-start gap-2 px-4 text-sm text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0" />
            <p>
              Early days: {booked === 0 ? "no bookings" : `only ${booked} booking${booked === 1 ? "" : "s"}`} in this
              period. Rates and trends here become meaningful after about 10 bookings, so treat them as a rough guide
              until then, or pick a longer range.
            </p>
          </CardContent>
        </Card>
      )}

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

    </div>
  );
}
