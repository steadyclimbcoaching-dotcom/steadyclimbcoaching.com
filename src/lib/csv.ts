import { BOOKING_TIMEZONE } from "@/lib/bookingConfig";
import { dateStringInTimeZone } from "@/lib/timezone";

/** One CSV cell. Text that a spreadsheet would run as a formula is
 * prefixed with an apostrophe (CSV injection). */
export function csvCell(value: string | number | null | undefined): string {
  if (value == null) return "";
  let s = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** A whole file: header row, then one line per row. Starts with a BOM so
 * Excel opens it as UTF-8 (names with accents). */
export function toCsv(header: string[], rows: (string | number | null | undefined)[][]): string {
  const lines = [header, ...rows].map((r) => r.map(csvCell).join(","));
  return "﻿" + lines.join("\r\n") + "\r\n";
}

export const csvDollars = (cents: number | null) => (cents == null ? "" : (cents / 100).toFixed(2));
/** YYYY-MM-DD in Richard's time zone. */
export const csvDate = (d: Date | null) => (d ? dateStringInTimeZone(d, BOOKING_TIMEZONE) : "");
/** "14:30" in Richard's time zone. */
export const csvTime = (d: Date | null) =>
  d ? d.toLocaleTimeString("en-GB", { timeZone: BOOKING_TIMEZONE, hour: "2-digit", minute: "2-digit" }) : "";

/** The response for a CSV download: never cached (client names, amounts). */
export function csvResponse(body: string, filename: string) {
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
