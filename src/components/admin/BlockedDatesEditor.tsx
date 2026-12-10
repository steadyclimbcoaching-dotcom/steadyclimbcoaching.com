"use client";

import { useState } from "react";
import { minutesToTimeInput, timeInputToMinutes } from "@/lib/timeInput";

interface BlockedDate {
  id: number;
  date: string;
  startMinutes: number | null;
  endMinutes: number | null;
  reason: string | null;
}

// "Thu, Dec 10, 2026": the stored value is a plain calendar date, so it's
// read as UTC noon to keep the browser's own timezone from shifting it a day.
function formatDate(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function sortBlocks(a: BlockedDate, b: BlockedDate) {
  return a.date.localeCompare(b.date) || (a.startMinutes ?? -1) - (b.startMinutes ?? -1);
}

export default function BlockedDatesEditor({
  initialBlockedDates,
}: {
  initialBlockedDates: BlockedDate[];
}) {
  const [dates, setDates] = useState(initialBlockedDates);
  const [date, setDate] = useState("");
  const [allDay, setAllDay] = useState(true);
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("12:00");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function addBlockedDate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/blocked-dates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          ...(allDay ? {} : { startMinutes: timeInputToMinutes(start), endMinutes: timeInputToMinutes(end) }),
          reason: reason || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to add");
        return;
      }
      setDates((prev) => [...prev, data.blockedDate].sort(sortBlocks));
      setDate("");
      setReason("");
    } finally {
      setSubmitting(false);
    }
  }

  async function removeBlockedDate(id: number) {
    if (!window.confirm("Unblock this time?")) return;
    setError(null);
    const res = await fetch("/api/admin/blocked-dates", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (!res.ok) {
      setError("Failed to remove — please try again.");
      return;
    }
    setDates((prev) => prev.filter((d) => d.id !== id));
  }

  return (
    <div className="admin-card mt-4 p-5">
      <div className="flex flex-col divide-y divide-text-muted/10">
        {dates.length === 0 && (
          <p className="py-4 font-body text-text-muted">Nothing blocked.</p>
        )}
        {dates.map((d) => (
          <div key={d.id} className="flex items-center justify-between gap-3 py-3">
            <p className="font-body text-text-secondary">
              {formatDate(d.date)} —{" "}
              {d.startMinutes == null || d.endMinutes == null
                ? "all day"
                : `${minutesToTimeInput(d.startMinutes)} to ${minutesToTimeInput(d.endMinutes)}`}
              {d.reason ? ` — ${d.reason}` : ""}
            </p>
            <button
              onClick={() => removeBlockedDate(d.id)}
              className="admin-btn-danger px-3 py-1.5 font-body text-sm"
            >
              Remove
            </button>
          </div>
        ))}
      </div>

      <form onSubmit={addBlockedDate} className="mt-6 flex flex-wrap items-end gap-3 border-t border-text-muted/10 pt-6">
        <label className="flex flex-col gap-1 font-body text-sm text-text-secondary">
          Date
          <input
            type="date"
            required
            className="input"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <label className="flex items-center gap-2 self-center pt-5 font-body text-sm text-text-secondary">
          <input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} />
          All day
        </label>
        {!allDay && (
          <>
            <label className="flex flex-col gap-1 font-body text-sm text-text-secondary">
              From
              <input type="time" required className="input" value={start} onChange={(e) => setStart(e.target.value)} />
            </label>
            <label className="flex flex-col gap-1 font-body text-sm text-text-secondary">
              To
              <input type="time" required className="input" value={end} onChange={(e) => setEnd(e.target.value)} />
            </label>
          </>
        )}
        <label className="flex flex-col gap-1 font-body text-sm text-text-secondary">
          Reason (optional)
          <input
            type="text"
            className="input"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
        <button
          type="submit"
          disabled={submitting}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
        >
          {allDay ? "Block date" : "Block time"}
        </button>
      </form>
      {error && <p className="mt-2 font-body text-sm text-destructive">{error}</p>}
    </div>
  );
}
