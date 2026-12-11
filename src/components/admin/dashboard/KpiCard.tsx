import { ArrowDownRight, ArrowUpRight, Minus, type LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { Sparkline } from "@/components/admin/dashboard/TrendChart";

// Template-style stat card: icon chip, big number, and the change vs the
// previous equal-length period. `goodWhenUp: false` flips the color logic
// for metrics where a rise is bad (abandonment, cancellations).
// `tone` tints the icon chip with one of the theme's chart colors, as the
// AdminCN Sales dashboard does (bg-chart-N/10 + text-chart-N).
const TONES = {
  1: "bg-chart-1/10 text-chart-1",
  2: "bg-chart-2/10 text-chart-2",
  3: "bg-chart-3/10 text-chart-3",
  4: "bg-chart-4/15 text-chart-4",
  5: "bg-chart-5/10 text-chart-5",
} as const;

export default function KpiCard({
  title,
  value,
  change,
  hint,
  icon: Icon,
  goodWhenUp = true,
  tone = 2,
  spark,
  bars,
  barLabels,
  footer,
}: {
  title: string;
  value: string;
  change?: number | null;
  hint?: string;
  icon: LucideIcon;
  goodWhenUp?: boolean;
  tone?: keyof typeof TONES;
  // Values across the period, drawn as a small line under the number.
  spark?: number[];
  // Or as small bars, one per day or week: these read well even when most
  // are zero, which a line doesn't.
  bars?: number[];
  barLabels?: string[];
  // Anything else under the number (a split, a progress bar).
  footer?: React.ReactNode;
}) {
  return (
    <Card className="gap-3 py-5">
      <CardContent className="px-5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          <span className={cn("flex size-8 items-center justify-center rounded-md", TONES[tone])}>
            <Icon className="size-4" />
          </span>
        </div>
        <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
          {change !== undefined && <Change value={change} goodWhenUp={goodWhenUp} />}
          {hint && <span>{hint}</span>}
        </div>
        {/* Needs a few non-zero points: a single spike reads as a glitch. */}
        {spark && spark.filter((v) => v > 0).length >= 3 && (
          <div className="mt-3">
            <Sparkline values={spark} color={`var(--chart-${tone})`} />
          </div>
        )}
        {bars && bars.some((v) => v > 0) && <MiniBars values={bars} labels={barLabels} tone={tone} />}
        {footer && <div className="mt-3">{footer}</div>}
      </CardContent>
    </Card>
  );
}

const BAR_TONES = {
  1: "bg-chart-1",
  2: "bg-chart-2",
  3: "bg-chart-3",
  4: "bg-chart-4",
  5: "bg-chart-5",
} as const;

// Plain CSS bars: no chart library for a decoration. Empty days are faint
// stubs, so the run of days still reads; the latest bar is full strength.
function MiniBars({ values, labels, tone }: { values: number[]; labels?: string[]; tone: keyof typeof TONES }) {
  const max = Math.max(...values);
  return (
    <div aria-hidden="true" className="mt-3 flex h-10 items-end gap-px">
      {values.map((v, i) => (
        <span
          key={i}
          title={labels?.[i] ? `${labels[i]}: ${v.toLocaleString("en-US")}` : undefined}
          className={cn(
            "min-h-0.5 flex-1 rounded-[2px]",
            BAR_TONES[tone],
            v === 0 ? "opacity-15" : i === values.length - 1 ? "opacity-100" : "opacity-60",
          )}
          style={{ height: v === 0 ? undefined : `${Math.max(8, (v / max) * 100)}%` }}
        />
      ))}
    </div>
  );
}

function Change({ value, goodWhenUp }: { value: number | null; goodWhenUp: boolean }) {
  if (value === null) {
    return <span className="font-medium text-foreground">New</span>;
  }
  const rounded = Math.round(value);
  if (rounded === 0) {
    return (
      <span className="inline-flex items-center gap-0.5 font-medium">
        <Minus className="size-3" />
        0%
      </span>
    );
  }
  const up = rounded > 0;
  const good = up === goodWhenUp;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-medium",
        good ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive",
      )}
    >
      <Icon className="size-3" />
      {up ? "+" : ""}
      {rounded}%
    </span>
  );
}
