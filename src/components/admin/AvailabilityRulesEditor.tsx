"use client";

import { useState } from "react";
import { minutesToTimeInput, timeInputToMinutes } from "@/lib/timeInput";

interface Rule {
  id: number;
  dayOfWeek: number;
  startMinutes: number;
  endMinutes: number;
  active: boolean;
}

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function AvailabilityRulesEditor({ initialRules }: { initialRules: Rule[] }) {
  const [rules, setRules] = useState(initialRules);
  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("17:00");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function addRule(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/availability-rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dayOfWeek,
          startMinutes: timeInputToMinutes(start),
          endMinutes: timeInputToMinutes(end),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to add");
        return;
      }
      setRules((prev) => [...prev, data.rule].sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startMinutes - b.startMinutes));
    } finally {
      setSubmitting(false);
    }
  }

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDay, setEditDay] = useState(1);
  const [editStart, setEditStart] = useState("09:00");
  const [editEnd, setEditEnd] = useState("17:00");

  function startEdit(r: Rule) {
    setError(null);
    setEditingId(r.id);
    setEditDay(r.dayOfWeek);
    setEditStart(minutesToTimeInput(r.startMinutes));
    setEditEnd(minutesToTimeInput(r.endMinutes));
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (editingId === null) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/availability-rules", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingId,
          dayOfWeek: editDay,
          startMinutes: timeInputToMinutes(editStart),
          endMinutes: timeInputToMinutes(editEnd),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to save — please try again.");
        return;
      }
      setRules((prev) =>
        prev
          .map((r) => (r.id === editingId ? data.rule : r))
          .sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startMinutes - b.startMinutes),
      );
      setEditingId(null);
    } finally {
      setSubmitting(false);
    }
  }

  async function deleteRule(id: number) {
    if (!window.confirm("Remove these hours?")) return;
    setError(null);
    const res = await fetch("/api/admin/availability-rules", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (!res.ok) {
      setError("Failed to remove — please try again.");
      return;
    }
    setRules((prev) => prev.filter((r) => r.id !== id));
  }

  return (
    <div className="admin-card mt-4 p-5">
      <div className="flex flex-col divide-y divide-text-muted/10">
        {rules.length === 0 && (
          <p className="py-4 font-body text-text-muted">
            No availability set — the booking calendar will show no open slots until you add hours.
          </p>
        )}
        {rules.map((r) =>
          editingId === r.id ? (
            <form key={r.id} onSubmit={saveEdit} className="flex flex-wrap items-end gap-3 py-3">
              <label className="flex flex-col gap-1 font-body text-sm text-text-secondary">
                Day
                <select className="input" value={editDay} onChange={(e) => setEditDay(Number(e.target.value))}>
                  {DAY_NAMES.map((name, i) => (
                    <option key={i} value={i}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 font-body text-sm text-text-secondary">
                Start
                <input type="time" required className="input" value={editStart} onChange={(e) => setEditStart(e.target.value)} />
              </label>
              <label className="flex flex-col gap-1 font-body text-sm text-text-secondary">
                End
                <input type="time" required className="input" value={editEnd} onChange={(e) => setEditEnd(e.target.value)} />
              </label>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setEditingId(null)}
                  className="rounded-md border px-3 py-1.5 font-body text-sm hover:bg-accent"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div key={r.id} className="flex items-center justify-between gap-3 py-3">
              <p className="font-body text-text-secondary">
                {DAY_NAMES[r.dayOfWeek]} — {minutesToTimeInput(r.startMinutes)} to{" "}
                {minutesToTimeInput(r.endMinutes)}
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => startEdit(r)}
                  className="rounded-md border px-3 py-1.5 font-body text-sm hover:bg-accent"
                >
                  Edit
                </button>
                <button
                  onClick={() => deleteRule(r.id)}
                  className="admin-btn-danger px-3 py-1.5 font-body text-sm"
                >
                  Remove
                </button>
              </div>
            </div>
          ),
        )}
      </div>

      <form onSubmit={addRule} className="mt-6 flex flex-wrap items-end gap-3 border-t border-text-muted/10 pt-6">
        <label className="flex flex-col gap-1 font-body text-sm text-text-secondary">
          Day
          <select
            className="input"
            value={dayOfWeek}
            onChange={(e) => setDayOfWeek(Number(e.target.value))}
          >
            {DAY_NAMES.map((name, i) => (
              <option key={i} value={i}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 font-body text-sm text-text-secondary">
          Start
          <input type="time" className="input" value={start} onChange={(e) => setStart(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1 font-body text-sm text-text-secondary">
          End
          <input type="time" className="input" value={end} onChange={(e) => setEnd(e.target.value)} />
        </label>
        <button
          type="submit"
          disabled={submitting}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
        >
          Add hours
        </button>
      </form>
      {error && <p className="mt-2 font-body text-sm text-destructive">{error}</p>}
    </div>
  );
}
