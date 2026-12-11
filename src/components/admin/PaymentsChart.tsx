"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";

const config = {
  card: { label: "Card", color: "var(--chart-2)" },
  offsite: { label: "Paid off-site", color: "var(--chart-1)" },
} satisfies ChartConfig;

export interface IncomePoint {
  label: string;
  card: number; // dollars
  offsite: number;
}

const money = (v: number) => `$${v.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;

/** Income per month after refunds, card and off-site stacked. */
export default function PaymentsChart({ data }: { data: IncomePoint[] }) {
  return (
    <ChartContainer config={config} className="aspect-auto h-64 w-full">
      <BarChart data={data} margin={{ left: -8, right: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={8} />
        <YAxis tickLine={false} axisLine={false} width={52} tickFormatter={money} allowDecimals={false} />
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent
              formatter={(value, name) => (
                <div className="flex w-full items-center justify-between gap-4">
                  <span className="text-muted-foreground">{config[name as keyof typeof config]?.label ?? name}</span>
                  <span className="font-mono font-medium tabular-nums">{money(Number(value))}</span>
                </div>
              )}
            />
          }
        />
        <ChartLegend content={<ChartLegendContent />} />
        <Bar dataKey="card" stackId="m" fill="var(--color-card)" radius={[0, 0, 4, 4]} />
        <Bar dataKey="offsite" stackId="m" fill="var(--color-offsite)" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ChartContainer>
  );
}
