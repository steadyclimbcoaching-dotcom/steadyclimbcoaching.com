import { describe, expect, it } from "vitest";
import {
  bucketIndexFor,
  buildBuckets,
  formatMoney,
  parseRange,
  pctChange,
  rangeBounds,
  rate,
  scheduleUtilization,
  subtractRanges,
  weekdayHourCounts,
} from "./adminMetricsMath";
import { classifyTrafficSource, captureTrafficSource } from "./trafficSource";

const TZ = "America/New_York";
// Thursday 2026-09-10, 12:00pm EDT.
const NOW = new Date("2026-09-10T16:00:00.000Z");

describe("ranges and ratios", () => {
  it("falls back to 30 days for an unknown range", () => {
    expect(parseRange("7d")).toBe("7d");
    expect(parseRange("1y")).toBe("30d");
    expect(parseRange(undefined)).toBe("30d");
  });

  it("puts the comparison window immediately before the current one", () => {
    const r = rangeBounds("7d", NOW);
    expect(r.end).toEqual(NOW);
    expect(r.prevEnd).toEqual(r.start);
    expect(r.start.getTime() - r.prevStart.getTime()).toBe(7 * 24 * 60 * 60_000);
  });

  it("reports no comparison (null) instead of infinity when the previous period was empty", () => {
    expect(pctChange(5, 0)).toBeNull();
    expect(pctChange(0, 0)).toBe(0);
    expect(pctChange(15, 10)).toBe(50);
    expect(pctChange(5, 10)).toBe(-50);
  });

  it("returns null for a zero denominator", () => {
    expect(rate(1, 0)).toBeNull();
    expect(rate(1, 4)).toBe(25);
  });
});

describe("chart buckets", () => {
  it("uses daily buckets for 30 days and weekly for 90", () => {
    expect(buildBuckets(rangeBounds("30d", NOW), TZ)).toHaveLength(30);
    expect(buildBuckets(rangeBounds("90d", NOW), TZ)).toHaveLength(13);
  });

  it("ends on today and assigns a date to the bucket that contains it", () => {
    const daily = buildBuckets(rangeBounds("7d", NOW), TZ);
    expect(daily.at(-1)!.key).toBe("2026-09-10");
    expect(bucketIndexFor(daily, "2026-09-10")).toBe(6);
    expect(bucketIndexFor(daily, "2026-09-04")).toBe(0);
    expect(bucketIndexFor(daily, "2026-08-01")).toBe(-1);

    const weekly = buildBuckets(rangeBounds("90d", NOW), TZ);
    expect(weekly.at(-1)!.key).toBe("2026-09-04"); // last bucket = most recent 7 days
    expect(bucketIndexFor(weekly, "2026-09-06")).toBe(weekly.length - 1);
  });
});

describe("subtractRanges", () => {
  it("cuts blocks out of a range", () => {
    expect(subtractRanges([540, 1020], [[600, 660]])).toEqual([[540, 600], [660, 1020]]);
    expect(subtractRanges([540, 600], [[500, 700]])).toEqual([]);
    expect(subtractRanges([540, 600], [[600, 700]])).toEqual([[540, 600]]);
  });
});

describe("scheduleUtilization", () => {
  // Open 9:00–11:00 every Friday (2 hours).
  const rules = [{ dayOfWeek: 5, startMinutes: 9 * 60, endMinutes: 11 * 60 }];

  it("counts booked minutes inside open hours against capacity", () => {
    const fri = new Date("2026-09-11T13:00:00.000Z"); // 9:00 EDT Friday
    const result = scheduleUtilization({
      rules,
      blockedDates: new Set(),
      bookings: [{ start: fri, end: new Date(fri.getTime() + 60 * 60_000) }],
      now: NOW,
      days: 7,
      timeZone: TZ,
    });
    expect(result.openMinutes).toBe(120);
    expect(result.bookedMinutes).toBe(60);
    expect(result.utilization).toBe(50);
  });

  it("gives a blocked date no capacity", () => {
    const result = scheduleUtilization({
      rules,
      blockedDates: new Set(["2026-09-11"]),
      bookings: [],
      now: NOW,
      days: 7,
      timeZone: TZ,
    });
    expect(result.openMinutes).toBe(0);
    expect(result.utilization).toBeNull();
  });

  it("takes blocked hours out of a day's capacity", () => {
    const result = scheduleUtilization({
      rules,
      blockedDates: new Set(),
      blockedTimes: new Map([["2026-09-11", [[9 * 60 + 30, 10 * 60] as [number, number]]]]),
      bookings: [],
      now: NOW,
      days: 7,
      timeZone: TZ,
    });
    expect(result.openMinutes).toBe(90);
  });

  it("doesn't count hours of today that have already passed", () => {
    // Thursday 9–11 is already over at noon on Thursday.
    const result = scheduleUtilization({
      rules: [{ dayOfWeek: 4, startMinutes: 9 * 60, endMinutes: 11 * 60 }],
      blockedDates: new Set(),
      bookings: [],
      now: NOW,
      days: 6,
      timeZone: TZ,
    });
    expect(result.openMinutes).toBe(0);
  });
});

describe("weekdayHourCounts", () => {
  it("buckets by local weekday and hour, Monday first", () => {
    const grid = weekdayHourCounts(
      [new Date("2026-09-11T13:00:00.000Z"), new Date("2026-09-11T13:30:00.000Z"), new Date("2026-09-14T22:00:00.000Z")],
      TZ,
    );
    expect(grid[4][9]).toBe(2); // Friday 9am EDT
    expect(grid[0][18]).toBe(1); // Monday 6pm EDT
  });
});

describe("traffic sources", () => {
  it("keeps only the referring host and ignores same-site referrers", () => {
    expect(captureTrafficSource("https://www.google.com/search?q=trainer", "https://rp.com/")).toEqual({ ref: "www.google.com" });
    expect(captureTrafficSource("https://rp.com/privacy-policy", "https://rp.com/")).toEqual({});
    expect(captureTrafficSource("", "https://rp.com/?utm_source=instagram&utm_medium=bio")).toEqual({
      utm_source: "instagram",
      utm_medium: "bio",
    });
  });

  it("labels a visit by UTM source first, then referrer, else Direct", () => {
    expect(classifyTrafficSource({ utm_source: "instagram", ref: "www.google.com" })).toBe("Instagram");
    expect(classifyTrafficSource({ ref: "l.instagram.com" })).toBe("Instagram");
    expect(classifyTrafficSource({ ref: "www.google.co.uk" })).toBe("Google");
    expect(classifyTrafficSource({ ref: "www.someblog.net" })).toBe("someblog.net");
    expect(classifyTrafficSource({})).toBe("Direct");
    expect(classifyTrafficSource(null)).toBe("Not recorded");
  });
});

describe("formatMoney", () => {
  it("drops cents only for whole amounts", () => {
    expect(formatMoney(15000)).toBe("$150");
    expect(formatMoney(15050)).toBe("$150.50");
  });
});
