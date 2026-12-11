import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { integrationSettings } from "@/lib/db/schema";
import { BOOKING_TIMEZONE } from "@/lib/bookingConfig";
import { dateStringInTimeZone } from "@/lib/timezone";
import { monthlyIncome } from "@/lib/payments";
import { getPricingConfig } from "@/lib/pricing";

/**
 * Richard's monthly income goal, for the dashboard. Income is counted the
 * same way as on the Payments page: card and off-site payments taken this
 * month, after refunds.
 */

const KEY = "income_goal_monthly_cents";
/** $1,000,000 a month: anything above is a typo. */
export const MAX_GOAL_CENTS = 100_000_000;

export async function getIncomeGoalCents(): Promise<number | null> {
  const [row] = await db.select().from(integrationSettings).where(eq(integrationSettings.key, KEY));
  const n = row ? Number(row.value) : NaN;
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** null clears the goal. */
export async function saveIncomeGoalCents(cents: number | null): Promise<void> {
  if (cents === null) {
    await db.delete(integrationSettings).where(eq(integrationSettings.key, KEY));
    return;
  }
  if (!Number.isInteger(cents) || cents <= 0 || cents > MAX_GOAL_CENTS) throw new Error("invalid goal");
  const value = String(cents);
  await db
    .insert(integrationSettings)
    .values({ key: KEY, value })
    .onConflictDoUpdate({ target: integrationSettings.key, set: { value, updatedAt: new Date() } });
}

export interface GoalProgress {
  goalCents: number | null;
  earnedCents: number;
  lastMonthCents: number;
  /** 0–100+, null without a goal. */
  percent: number | null;
  /** Including today. */
  daysLeft: number;
  daysInMonth: number;
  /** Where a steady month would be by today, null without a goal. */
  pace: "ahead" | "on_track" | "behind" | null;
  remainingCents: number;
  /** Sessions at the current price that would close the gap. */
  sessionsToGoal: number | null;
  monthLabel: string;
}

/** Pure, for testing: the numbers behind the goal card. */
export function goalProgress(input: {
  goalCents: number | null;
  earnedCents: number;
  lastMonthCents: number;
  sessionPriceCents: number | null;
  today: string; // YYYY-MM-DD in Richard's time zone
}): GoalProgress {
  const [y, m, d] = input.today.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const daysLeft = daysInMonth - d + 1;
  const goal = input.goalCents;
  const remainingCents = goal ? Math.max(0, goal - input.earnedCents) : 0;
  let pace: GoalProgress["pace"] = null;
  if (goal) {
    // Expected by the end of today on a steady month; within 10% counts as on track.
    const expected = (goal * d) / daysInMonth;
    pace = input.earnedCents >= goal || input.earnedCents >= expected * 1.1
      ? "ahead"
      : input.earnedCents >= expected * 0.9
        ? "on_track"
        : "behind";
  }
  return {
    goalCents: goal,
    earnedCents: input.earnedCents,
    lastMonthCents: input.lastMonthCents,
    percent: goal ? Math.round((input.earnedCents / goal) * 100) : null,
    daysLeft,
    daysInMonth,
    pace,
    remainingCents,
    sessionsToGoal:
      goal && remainingCents > 0 && input.sessionPriceCents && input.sessionPriceCents > 0
        ? Math.ceil(remainingCents / input.sessionPriceCents)
        : null,
    monthLabel: new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString("en-US", { month: "long", timeZone: "UTC" }),
  };
}

export async function getGoalProgress(now: Date): Promise<GoalProgress> {
  const [goalCents, months, pricing] = await Promise.all([
    getIncomeGoalCents(),
    monthlyIncome(now, 2),
    getPricingConfig().catch(() => null),
  ]);
  const [last, current] = months;
  const net = (mo: (typeof months)[number]) => mo.cardCents + mo.offsiteCents;
  return goalProgress({
    goalCents,
    earnedCents: net(current),
    lastMonthCents: net(last),
    sessionPriceCents: pricing?.amountCents ?? null,
    today: dateStringInTimeZone(now, BOOKING_TIMEZONE),
  });
}
