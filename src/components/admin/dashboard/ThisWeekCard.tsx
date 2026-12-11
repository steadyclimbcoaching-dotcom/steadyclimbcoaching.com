import Link from "next/link";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { WeekSchedule } from "@/lib/weekSchedule";

function dayLabel(date: string, opts: Intl.DateTimeFormatOptions) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { timeZone: "UTC", ...opts });
}

/** Sessions per day this week, Monday to Sunday, with today marked. */
export default function ThisWeekCard({ week }: { week: WeekSchedule }) {
  const max = Math.max(1, ...week.days.map((d) => d.training + d.calls));
  const diff = week.total - week.lastWeekTotal;
  const first = week.days[0].date;
  const last = week.days[6].date;

  return (
    <Card>
      <CardHeader>
        <CardTitle>This week</CardTitle>
        <CardDescription>
          {dayLabel(first, { month: "short", day: "numeric" })} – {dayLabel(last, { month: "short", day: "numeric" })}
        </CardDescription>
        <CardAction>
          <Link
            href="/admin/bookings?view=calendar"
            className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Calendar
          </Link>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <div>
          <p className="flex items-baseline gap-2">
            <span className="text-4xl font-semibold tracking-tight tabular-nums">{week.total}</span>
            <span className="text-sm text-muted-foreground">session{week.total === 1 ? "" : "s"}</span>
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {week.total === 0
              ? "Nothing booked this week yet."
              : [
                  week.training && `${week.training} training`,
                  week.calls && `${week.calls} call${week.calls === 1 ? "" : "s"}`,
                  week.remaining && `${week.remaining} still to come`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {diff === 0
              ? `Same as last week (${week.lastWeekTotal})`
              : `${diff > 0 ? "Up" : "Down"} from ${week.lastWeekTotal} last week`}
          </p>
        </div>

        {/* One column per day; training below, calls on top. */}
        <div className="grid grid-cols-7 gap-2" role="img" aria-label={`Sessions per day this week: ${week.days.map((d) => `${d.label} ${d.training + d.calls}`).join(", ")}`}>
          {week.days.map((d) => {
            const n = d.training + d.calls;
            return (
              <div key={d.date} className="flex flex-col items-center gap-1.5">
                <div className="flex h-24 w-full max-w-8 flex-col justify-end">
                  {n > 0 && <span className="mb-1 text-center text-xs font-medium tabular-nums">{n}</span>}
                  {d.calls > 0 && (
                    <span
                      className={cn("w-full bg-chart-1", d.training === 0 ? "rounded-md" : "rounded-t-md")}
                      style={{ height: `${(d.calls / max) * 72}px` }}
                    />
                  )}
                  {d.training > 0 && (
                    <span
                      className={cn("w-full bg-chart-2", d.calls === 0 ? "rounded-md" : "rounded-b-md")}
                      style={{ height: `${(d.training / max) * 72}px` }}
                    />
                  )}
                  {n === 0 && <span className="h-1 w-full rounded-full bg-muted" />}
                </div>
                <span
                  className={cn(
                    "flex size-6 items-center justify-center rounded-full text-xs",
                    d.isToday ? "bg-primary font-semibold text-primary-foreground" : "text-muted-foreground",
                  )}
                >
                  {d.label}
                </span>
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-chart-2" /> Training
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-chart-1" /> Strategy calls
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
