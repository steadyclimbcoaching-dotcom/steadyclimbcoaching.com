// Minimal IANA-timezone helpers built on Intl (no date library dependency).
// The recipe: format a UTC instant as wall-clock time IN the target zone,
// then diff that against the instant itself to get the zone's offset AT
// that specific moment — this is what makes it DST-correct without a
// tz-data package, since the offset is recomputed per-instant, not cached.

/** "YYYY-MM-DD" calendar date for `date`, as seen in `timeZone`. */
export function dateStringInTimeZone(date: Date, timeZone: string): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** 0 (Sunday) .. 6 (Saturday) for a "YYYY-MM-DD" calendar date. Day-of-week
 * only depends on the calendar date itself, not the timezone, once you
 * already have the correct Y-M-D triple. */
export function dayOfWeekForDateString(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function offsetMinutesAt(instant: Date, timeZone: string): number {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const parts = Object.fromEntries(
    dtf.formatToParts(instant).map((p) => [p.type, p.value]),
  );
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second),
  );
  return (asUtc - instant.getTime()) / 60_000;
}

/** Converts a wall-clock "YYYY-MM-DD" + minutes-since-midnight in
 * `timeZone` into the concrete UTC instant it refers to. */
export function zonedTimeToUtc(
  dateStr: string,
  minutesSinceMidnight: number,
  timeZone: string,
): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  const hh = Math.floor(minutesSinceMidnight / 60);
  const mm = minutesSinceMidnight % 60;

  // First guess: treat the wall-clock time as if it were UTC, then correct
  // by the zone's actual offset at that instant.
  const utcGuess = new Date(Date.UTC(y, m - 1, d, hh, mm));
  const offset = offsetMinutesAt(utcGuess, timeZone);
  return new Date(utcGuess.getTime() - offset * 60_000);
}
