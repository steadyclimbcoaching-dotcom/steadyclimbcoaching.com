import { describe, expect, it } from "vitest";
import { monthGrid, parseMonth } from "./CalendarView";

describe("monthGrid", () => {
  it("starts on the Sunday on or before the 1st and runs six weeks", () => {
    const days = monthGrid("2026-12"); // Dec 1 2026 is a Tuesday
    expect(days).toHaveLength(42);
    expect(days[0]).toBe("2026-11-29");
    expect(days[2]).toBe("2026-12-01");
    expect(days[41]).toBe("2027-01-09");
  });

  it("starts on the 1st when the month begins on a Sunday", () => {
    expect(monthGrid("2026-11")[0]).toBe("2026-11-01");
  });

  it("crosses the March clock change without skipping a day", () => {
    const days = monthGrid("2027-03");
    expect(days).toContain("2027-03-14");
    expect(new Set(days).size).toBe(42);
  });
});

describe("parseMonth", () => {
  it("accepts YYYY-MM and falls back to today's month", () => {
    expect(parseMonth("2027-02", "2026-12-11")).toBe("2027-02");
    expect(parseMonth("2027-13", "2026-12-11")).toBe("2026-12");
    expect(parseMonth("../x", "2026-12-11")).toBe("2026-12");
    expect(parseMonth(undefined, "2026-12-11")).toBe("2026-12");
  });
});
