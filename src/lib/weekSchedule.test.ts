import { describe, expect, it } from "vitest";
import { summarizeWeek, weekDates } from "./weekSchedule";

const TZ = "America/New_York";

describe("weekDates", () => {
  it("runs Monday to Sunday", () => {
    // Fri Dec 11 2026
    expect(weekDates("2026-12-11")).toEqual([
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
      "2026-12-11",
      "2026-12-12",
      "2026-12-13",
    ]);
    // A Sunday belongs to the week that started the Monday before.
    expect(weekDates("2026-12-13")[0]).toBe("2026-12-07");
    expect(weekDates("2026-12-07")[0]).toBe("2026-12-07");
  });
});

describe("summarizeWeek", () => {
  const now = new Date("2026-12-11T17:00:00Z"); // Fri, noon Eastern

  it("counts training and calls per day, marks today and what's still to come", () => {
    const w = summarizeWeek(
      [
        { start: new Date("2026-12-07T15:00:00Z"), sessionType: "training_session" },
        { start: new Date("2026-12-11T15:00:00Z"), sessionType: "training_session" },
        { start: new Date("2026-12-11T20:00:00Z"), sessionType: "discovery_call" },
        // 11 PM Saturday Eastern is Sunday in UTC: still Saturday here.
        { start: new Date("2026-12-13T04:00:00Z"), sessionType: "training_session" },
        // Next week: ignored.
        { start: new Date("2026-12-14T15:00:00Z"), sessionType: "training_session" },
      ],
      2,
      now,
      TZ,
    );
    expect(w.days.map((d) => d.training + d.calls)).toEqual([1, 0, 0, 0, 2, 1, 0]);
    expect(w.days.find((d) => d.isToday)?.label).toBe("Fr");
    expect(w).toMatchObject({ training: 3, calls: 1, total: 4, lastWeekTotal: 2, remaining: 2 });
  });
});
