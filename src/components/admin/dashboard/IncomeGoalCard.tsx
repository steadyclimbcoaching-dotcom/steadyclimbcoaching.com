"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Pencil, Target } from "lucide-react";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { GoalProgress } from "@/lib/incomeGoal";
import { cn } from "@/lib/utils";

const money = (cents: number) =>
  (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

const PACE = {
  ahead: { label: "Ahead of pace", tone: "text-emerald-700 dark:text-emerald-400" },
  on_track: { label: "On track", tone: "text-emerald-700 dark:text-emerald-400" },
  behind: { label: "Behind pace", tone: "text-amber-700 dark:text-amber-400" },
} as const;

function Ring({ percent }: { percent: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const shown = Math.min(100, Math.max(0, percent));
  return (
    <svg viewBox="0 0 120 120" className="size-32 shrink-0 -rotate-90" aria-hidden>
      <circle cx="60" cy="60" r={r} fill="none" strokeWidth="10" className="stroke-muted" />
      <circle
        cx="60"
        cy="60"
        r={r}
        fill="none"
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - shown / 100)}
        className={cn("transition-[stroke-dashoffset] duration-700", percent >= 100 ? "stroke-emerald-500" : "stroke-primary")}
      />
    </svg>
  );
}

function GoalEditor({ goalCents }: { goalCents: number | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(goalCents ? String(goalCents / 100) : "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save(cents: number | null) {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/income-goal", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goalCents: cents }),
      });
      if (!res.ok) {
        setError(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Couldn't save. Try again.");
        return;
      }
      setOpen(false);
      router.refresh();
    } catch {
      setError("Couldn't save. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const dollars = Number(value.replace(/[$,\s]/g, ""));
    if (!Number.isFinite(dollars) || dollars < 1 || dollars > 1_000_000) {
      setError("Enter an amount between $1 and $1,000,000.");
      return;
    }
    save(Math.round(dollars * 100));
  }

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) {
          setValue(goalCents ? String(goalCents / 100) : "");
          setError(null);
        }
      }}
    >
      <PopoverTrigger asChild>
        {goalCents ? (
          <Button variant="ghost" size="sm" aria-label="Change monthly goal">
            <Pencil />
            Edit
          </Button>
        ) : (
          <Button size="sm">
            <Target />
            Set a goal
          </Button>
        )}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72">
        <form onSubmit={onSubmit} className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="income-goal">Monthly income goal</Label>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">
                $
              </span>
              <Input
                id="income-goal"
                inputMode="decimal"
                autoComplete="off"
                placeholder="3,000"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className="pl-6"
                aria-invalid={!!error}
                aria-describedby={error ? "income-goal-error" : undefined}
                autoFocus
              />
            </div>
            <p className="text-xs text-muted-foreground">Card and off-site payments, after refunds. Same every month.</p>
            {error && (
              <p id="income-goal-error" className="text-xs text-destructive">
                {error}
              </p>
            )}
          </div>
          <div className="flex items-center justify-between gap-2">
            {goalCents ? (
              <Button type="button" variant="ghost" size="sm" disabled={saving} onClick={() => save(null)}>
                Remove goal
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}

/** The dashboard's monthly income goal: a ring, the pace, and what's left. */
export default function IncomeGoalCard({ progress: p }: { progress: GoalProgress }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{p.monthLabel} goal</CardTitle>
        <CardDescription>
          {p.goalCents ? `${p.daysLeft} day${p.daysLeft === 1 ? "" : "s"} left this month` : "Income this month"}
        </CardDescription>
        <CardAction>
          <GoalEditor goalCents={p.goalCents} />
        </CardAction>
      </CardHeader>
      <CardContent>
        {p.goalCents && p.percent !== null ? (
          <div className="flex items-center gap-5">
            <div className="relative">
              <Ring percent={p.percent} />
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-semibold tabular-nums">{p.percent}%</span>
                <span className="text-xs text-muted-foreground">of goal</span>
              </div>
            </div>
            <div className="flex min-w-0 flex-col gap-1 text-sm">
              <p>
                <span className="text-lg font-semibold tabular-nums">{money(p.earnedCents)}</span>
                <span className="text-muted-foreground"> of {money(p.goalCents)}</span>
              </p>
              {p.pace && <p className={cn("font-medium", PACE[p.pace].tone)}>{p.percent >= 100 ? "Goal reached" : PACE[p.pace].label}</p>}
              {p.remainingCents > 0 && (
                <p className="text-xs text-muted-foreground">
                  {money(p.remainingCents)} to go
                  {p.sessionsToGoal ? ` · about ${p.sessionsToGoal} more session${p.sessionsToGoal === 1 ? "" : "s"}` : ""}
                </p>
              )}
              <p className="text-xs text-muted-foreground">Last month: {money(p.lastMonthCents)}</p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <p className="text-2xl font-semibold tabular-nums">{money(p.earnedCents)}</p>
            <p className="text-sm text-muted-foreground">
              Last month: {money(p.lastMonthCents)}. Set a monthly goal to see how you&apos;re pacing.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
