"use client";

import { useState } from "react";

interface DaySlots {
  date: string; // "YYYY-MM-DD"
  slots: string[];
}

const WEEKDAY_LABELS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const MONTH_LABELS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

// A real month-grid calendar (not a flat scrolling list of the next N
// days) — days with open slots are clickable, everything else (past dates,
// dates with no availability, dates outside the booking window) is greyed
// out but still shown in its correct place in the month.
export default function MonthCalendar({
  days,
  selectedDate,
  onSelectDate,
}: {
  days: DaySlots[];
  selectedDate: string | null;
  onSelectDate: (date: string) => void;
}) {
  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth()); // 0-indexed

  const availableSet = new Set(days.map((d) => d.date));

  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const cells: (string | null)[] = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(`${viewYear}-${pad(viewMonth + 1)}-${pad(d)}`);
  }

  const canGoPrev =
    viewYear > today.getFullYear() ||
    (viewYear === today.getFullYear() && viewMonth > today.getMonth());

  function prevMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={prevMonth}
          disabled={!canGoPrev}
          className="px-2 py-1 font-body text-lg text-text-secondary disabled:opacity-20"
          aria-label="Previous month"
        >
          ‹
        </button>
        <p className="font-display text-sm font-bold text-text-primary">
          {MONTH_LABELS[viewMonth]} {viewYear}
        </p>
        <button
          type="button"
          onClick={nextMonth}
          className="px-2 py-1 font-body text-lg text-text-secondary"
          aria-label="Next month"
        >
          ›
        </button>
      </div>

      <div className="mt-3 grid grid-cols-7 gap-1 text-center">
        {WEEKDAY_LABELS.map((w) => (
          <p key={w} className="font-body text-xs text-text-muted">
            {w}
          </p>
        ))}
        {cells.map((date, i) => {
          if (!date) return <div key={`blank-${i}`} />;
          const isAvailable = availableSet.has(date);
          const dayNum = Number(date.slice(-2));
          return (
            <button
              type="button"
              key={date}
              disabled={!isAvailable}
              onClick={() => onSelectDate(date)}
              className={`aspect-square rounded-sm border font-body text-sm ${
                selectedDate === date
                  ? "border-accent bg-accent text-accent-text"
                  : isAvailable
                    ? "border-text-muted/30 text-text-secondary hover:border-accent/50"
                    : "border-transparent text-text-muted/25"
              }`}
            >
              {dayNum}
            </button>
          );
        })}
      </div>
    </div>
  );
}
