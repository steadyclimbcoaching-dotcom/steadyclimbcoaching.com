import { describe, expect, it } from "vitest";
import { dateStringInTimeZone, dayOfWeekForDateString, zonedTimeToUtc } from "./timezone";

const NY = "America/New_York";

describe("zonedTimeToUtc", () => {
  it("converts a winter (EST, UTC-5) wall-clock time correctly", () => {
    // 2026-01-15 09:00 America/New_York (EST) => 14:00 UTC.
    const result = zonedTimeToUtc("2026-01-15", 9 * 60, NY);
    expect(result.toISOString()).toBe("2026-01-15T14:00:00.000Z");
  });

  it("converts a summer (EDT, UTC-4) wall-clock time correctly", () => {
    // 2026-07-15 09:00 America/New_York (EDT) => 13:00 UTC.
    const result = zonedTimeToUtc("2026-07-15", 9 * 60, NY);
    expect(result.toISOString()).toBe("2026-07-15T13:00:00.000Z");
  });

  it("is DST-correct on the spring-forward transition day (2026-03-08)", () => {
    // Clocks jump 2:00am -> 3:00am EDT. 9:00am local that day is already
    // EDT (UTC-4), not EST (UTC-5) — a naive fixed-offset conversion would
    // get this wrong.
    const result = zonedTimeToUtc("2026-03-08", 9 * 60, NY);
    expect(result.toISOString()).toBe("2026-03-08T13:00:00.000Z");
  });

  it("is DST-correct on the fall-back transition day (2026-11-01)", () => {
    // Clocks fall back 2:00am EDT -> 1:00am EST. 9:00am local that day is
    // already EST (UTC-5).
    const result = zonedTimeToUtc("2026-11-01", 9 * 60, NY);
    expect(result.toISOString()).toBe("2026-11-01T14:00:00.000Z");
  });
});

describe("dateStringInTimeZone", () => {
  it("returns the calendar date as seen in the target zone, not UTC", () => {
    // 2026-01-01 03:00 UTC is still 2025-12-31 22:00 in America/New_York.
    const date = new Date("2026-01-01T03:00:00.000Z");
    expect(dateStringInTimeZone(date, NY)).toBe("2025-12-31");
  });

  it("agrees with the UTC date when well within the same calendar day", () => {
    const date = new Date("2026-06-15T18:00:00.000Z");
    expect(dateStringInTimeZone(date, NY)).toBe("2026-06-15");
  });
});

describe("dayOfWeekForDateString", () => {
  it("returns 0 for a known Sunday", () => {
    expect(dayOfWeekForDateString("2026-03-08")).toBe(0);
  });

  it("returns 3 for a known Wednesday", () => {
    expect(dayOfWeekForDateString("2026-09-02")).toBe(3);
  });
});
