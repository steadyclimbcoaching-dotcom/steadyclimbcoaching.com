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
      </CardContent>
    </Card>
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
