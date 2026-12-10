"use client";

import { useState } from "react";
import { CalendarX2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { minutesToLabel, timeInputToMinutes } from "@/lib/timeInput";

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

function formatRange(d: BlockedDate): string {
  return d.startMinutes == null || d.endMinutes == null
    ? "All day"
    : `${minutesToLabel(d.startMinutes)} – ${minutesToLabel(d.endMinutes)}`;
}

function sortBlocks(a: BlockedDate, b: BlockedDate) {
  return a.date.localeCompare(b.date) || (a.startMinutes ?? -1) - (b.startMinutes ?? -1);
}

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`flex flex-col gap-1.5 text-sm font-medium ${className ?? ""}`}>
      {label}
      {children}
    </label>
  );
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
        setError(
          data.error === "start must be before end"
            ? "The end time needs to be after the start time."
            : (data.error ?? "Couldn't save — please try again."),
        );
        return;
      }
      setDates((prev) => [...prev, data.blockedDate].sort(sortBlocks));
      setDate("");
      setReason("");
    } finally {
      setSubmitting(false);
    }
  }

  async function removeBlockedDate(d: BlockedDate) {
    if (!window.confirm(`Unblock ${formatDate(d.date)} (${formatRange(d).toLowerCase()})?`)) return;
    setError(null);
    const res = await fetch("/api/admin/blocked-dates", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: d.id }),
    });
    if (!res.ok) {
      setError("Couldn't remove — please try again.");
      return;
    }
    setDates((prev) => prev.filter((x) => x.id !== d.id));
  }

  return (
    <div className="flex flex-col gap-6">
      {dates.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Nothing blocked.</p>
      ) : (
        <ul className="flex flex-col divide-y rounded-lg border">
          {dates.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
              <div className="min-w-0 text-sm">
                <p>
                  <span className="font-medium">{formatDate(d.date)}</span>
                  <span className="text-muted-foreground tabular-nums"> · {formatRange(d)}</span>
                </p>
                {d.reason && <p className="truncate text-xs text-muted-foreground">{d.reason}</p>}
              </div>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={`Unblock ${formatDate(d.date)}`}
                className="shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                onClick={() => removeBlockedDate(d)}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={addBlockedDate} className="flex flex-col gap-3">
        <div className="grid gap-3 sm:grid-cols-3 sm:items-end">
          <Field label="Date">
            <Input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          {!allDay && (
            <>
              <Field label="From">
                <Input type="time" required value={start} onChange={(e) => setStart(e.target.value)} />
              </Field>
              <Field label="To">
                <Input type="time" required value={end} onChange={(e) => setEnd(e.target.value)} />
              </Field>
            </>
          )}
        </div>
        <label className="flex w-fit items-center gap-2 text-sm">
          <input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} className="size-4 accent-primary" />
          All day <span className="text-muted-foreground">(untick to block just some hours)</span>
        </label>
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <Field label="Reason (optional, only you see this)">
            <Input type="text" maxLength={200} placeholder="e.g. Holiday, dentist" value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
          <Button type="submit" disabled={submitting}>
            <CalendarX2 /> {allDay ? "Block day" : "Block time"}
          </Button>
        </div>
      </form>
      {error && <p className="-mt-3 text-sm text-destructive">{error}</p>}
    </div>
  );
}
