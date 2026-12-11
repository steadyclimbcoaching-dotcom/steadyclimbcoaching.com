import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { integrationSettings } from "@/lib/db/schema";
import { ADMIN_SESSION_COOKIE, createSessionToken } from "@/lib/adminAuth";
import { getIncomeGoalCents, goalProgress, saveIncomeGoalCents } from "./incomeGoal";

const base = { lastMonthCents: 250_000, sessionPriceCents: 15_000 };

describe("goalProgress", () => {
  it("works out percent, days left, what's to go and sessions to get there", () => {
    const p = goalProgress({ ...base, goalCents: 300_000, earnedCents: 120_000, today: "2026-12-11" });
    expect(p).toMatchObject({
      percent: 40,
      daysInMonth: 31,
      daysLeft: 21,
      remainingCents: 180_000,
      sessionsToGoal: 12,
      monthLabel: "December",
    });
  });

  it("calls the pace against a steady month, with 10% either way counting as on track", () => {
    // Day 15 of 30: a steady month would be at half.
    const at = (earned: number) =>
      goalProgress({ ...base, goalCents: 200_000, earnedCents: earned, today: "2026-11-15" }).pace;
    expect(at(100_000)).toBe("on_track");
    expect(at(92_000)).toBe("on_track");
    expect(at(80_000)).toBe("behind");
    expect(at(115_000)).toBe("ahead");
  });

  it("is done once the goal is reached, even early in the month", () => {
    const p = goalProgress({ ...base, goalCents: 100_000, earnedCents: 130_000, today: "2026-02-03" });
    expect(p).toMatchObject({ percent: 130, pace: "ahead", remainingCents: 0, sessionsToGoal: null, daysLeft: 26 });
  });

  it("without a goal, still reports this month and last", () => {
    const p = goalProgress({ ...base, goalCents: null, earnedCents: 5_000, today: "2026-12-31" });
    expect(p).toMatchObject({ percent: null, pace: null, earnedCents: 5_000, lastMonthCents: 250_000, daysLeft: 1 });
  });
});

describe("saving the goal", () => {
  beforeEach(async () => {
    await db.delete(integrationSettings);
  });

  it("saves, changes and removes it", async () => {
    expect(await getIncomeGoalCents()).toBeNull();
    await saveIncomeGoalCents(300_000);
    await saveIncomeGoalCents(350_000);
    expect(await getIncomeGoalCents()).toBe(350_000);
    await saveIncomeGoalCents(null);
    expect(await getIncomeGoalCents()).toBeNull();
  });

  it("refuses nonsense", async () => {
    await expect(saveIncomeGoalCents(-5)).rejects.toThrow();
    await expect(saveIncomeGoalCents(1.5)).rejects.toThrow();
  });

  describe("API", () => {
    const req = (body: unknown, role?: "client" | "agency") =>
      new NextRequest("http://localhost/api/admin/income-goal", {
        method: "PUT",
        body: JSON.stringify(body),
        headers: {
          "content-type": "application/json",
          ...(role ? { cookie: `${ADMIN_SESSION_COOKIE}=${createSessionToken(role)}` } : {}),
        },
      });

    it("needs an admin session", async () => {
      const { PUT } = await import("@/app/api/admin/income-goal/route");
      expect((await PUT(req({ goalCents: 300_000 }))).status).toBe(401);
      expect(await getIncomeGoalCents()).toBeNull();
    });

    it("lets Richard set it, and rejects amounts out of range", async () => {
      const { PUT } = await import("@/app/api/admin/income-goal/route");
      expect((await PUT(req({ goalCents: 300_000 }, "client"))).status).toBe(200);
      expect(await getIncomeGoalCents()).toBe(300_000);
      expect((await PUT(req({ goalCents: 0 }, "client"))).status).toBe(400);
      expect((await PUT(req({ goalCents: 200_000_000 }, "client"))).status).toBe(400);
      expect((await PUT(req({ goalCents: "lots" }, "client"))).status).toBe(400);
      expect(await getIncomeGoalCents()).toBe(300_000);
    });
  });
});
