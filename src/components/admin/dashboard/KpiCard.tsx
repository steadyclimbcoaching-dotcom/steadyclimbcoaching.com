import { ArrowDownRight, ArrowUpRight, Minus, type LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

// Template-style stat card: icon chip, big number, and the change vs the
// previous equal-length period. `goodWhenUp: false` flips the color logic
// for metrics where a rise is bad (abandonment, cancellations).
export default function KpiCard({
  title,
  value,
  change,
  hint,
  icon: Icon,
  goodWhenUp = true,
}: {
  title: string;
  value: string;
  change?: number | null;
  hint?: string;
  icon: LucideIcon;
  goodWhenUp?: boolean;
}) {
  return (
    <Card className="gap-3 py-5">
      <CardContent className="px-5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          <span className="flex size-8 items-center justify-center rounded-md bg-muted">
            <Icon className="size-4" />
          </span>
        </div>
        <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
          {change !== undefined && <Change value={change} goodWhenUp={goodWhenUp} />}
          {hint && <span>{hint}</span>}
        </div>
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
    <span className={cn("inline-flex items-center gap-0.5 font-medium", good ? "text-primary" : "text-destructive")}>
      <Icon className="size-3" />
      {up ? "+" : ""}
      {rounded}%
    </span>
  );
}
