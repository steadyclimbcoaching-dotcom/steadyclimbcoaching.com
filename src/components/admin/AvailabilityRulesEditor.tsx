"use client";

import { useState } from "react";

interface Rule {
  id: number;
  dayOfWeek: number;
  startMinutes: number;
  endMinutes: number;
  active: boolean;
}

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function minutesToTimeInput(minutes: number): string {
  const h = Math.floor(minutes / 60)
    .toString()
    .padStart(2, "0");
  const m = (minutes % 60).toString().padStart(2, "0");
  return `${h}:${m}`;
}

function timeInputToMinutes(value: string): number {
  const [h, m] = value.split(":").map(Number);
  return h * 60 + m;
}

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

  async function deleteRule(id: number) {
    setRules((prev) => prev.filter((r) => r.id !== id));
    await fetch("/api/admin/availability-rules", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
  }

  return (
    <div className="mt-4">
      <div className="flex flex-col divide-y divide-text-muted/20">
        {rules.length === 0 && (
          <p className="py-4 font-body text-text-muted">
            No availability set — the booking calendar will show no open slots until you add hours.
          </p>
        )}
        {rules.map((r) => (
          <div key={r.id} className="flex items-center justify-between py-3">
            <p className="font-body text-text-secondary">
              {DAY_NAMES[r.dayOfWeek]} — {minutesToTimeInput(r.startMinutes)} to{" "}
              {minutesToTimeInput(r.endMinutes)}
            </p>
            <button
              onClick={() => deleteRule(r.id)}
              className="font-body text-sm text-red-400 underline underline-offset-4"
            >
              Remove
            </button>
          </div>
        ))}
      </div>

      <form onSubmit={addRule} className="mt-6 flex flex-wrap items-end gap-3">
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
          className="rounded-sm bg-accent px-4 py-2 font-display text-sm font-bold text-accent-text disabled:opacity-60"
        >
          Add hours
        </button>
      </form>
      {error && <p className="mt-2 font-body text-sm text-red-400">{error}</p>}
    </div>
  );
}
