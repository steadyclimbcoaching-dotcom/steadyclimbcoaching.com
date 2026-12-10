"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { minutesToLabel, minutesToTimeInput, timeInputToMinutes } from "@/lib/timeInput";

interface Rule {
  id: number;
  dayOfWeek: number;
  startMinutes: number;
  endMinutes: number;
  active: boolean;
}

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// Native <select>, styled to match the shadcn <Input> next to it.
export const SELECT_CLASS =
  "h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/30";

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`flex flex-col gap-1.5 text-sm font-medium ${className ?? ""}`}>
      {label}
      {children}
    </label>
  );
}

function sortRules(a: Rule, b: Rule) {
  return a.dayOfWeek - b.dayOfWeek || a.startMinutes - b.startMinutes;
}

export default function AvailabilityRulesEditor({ initialRules }: { initialRules: Rule[] }) {
  const [rules, setRules] = useState(initialRules);
  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("17:00");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDay, setEditDay] = useState(1);
  const [editStart, setEditStart] = useState("09:00");
  const [editEnd, setEditEnd] = useState("17:00");

  async function send(method: "POST" | "PATCH", body: object) {
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/availability-rules", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error === "start must be before end" ? "The end time needs to be after the start time." : "Couldn't save — please try again.");
        return null;
      }
      return data.rule as Rule;
    } finally {
      setSubmitting(false);
    }
  }

  async function addRule(e: React.FormEvent) {
    e.preventDefault();
    const rule = await send("POST", { dayOfWeek, startMinutes: timeInputToMinutes(start), endMinutes: timeInputToMinutes(end) });
    if (rule) setRules((prev) => [...prev, rule].sort(sortRules));
  }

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
    const rule = await send("PATCH", {
      id: editingId,
      dayOfWeek: editDay,
      startMinutes: timeInputToMinutes(editStart),
      endMinutes: timeInputToMinutes(editEnd),
    });
    if (rule) {
      setRules((prev) => prev.map((r) => (r.id === editingId ? rule : r)).sort(sortRules));
      setEditingId(null);
    }
  }

  async function deleteRule(r: Rule) {
    if (!window.confirm(`Remove ${DAY_NAMES[r.dayOfWeek]}, ${minutesToLabel(r.startMinutes)} – ${minutesToLabel(r.endMinutes)}?`)) return;
    setError(null);
    const res = await fetch("/api/admin/availability-rules", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: r.id }),
    });
    if (!res.ok) {
      setError("Couldn't remove — please try again.");
      return;
    }
    setRules((prev) => prev.filter((x) => x.id !== r.id));
  }

  return (
    <div className="flex flex-col gap-6">
      {rules.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          No hours set yet — clients won&apos;t see any open times until you add some.
        </p>
      ) : (
        <ul className="flex flex-col divide-y rounded-lg border">
          {rules.map((r) =>
            editingId === r.id ? (
              <li key={r.id} className="bg-muted/40 p-3">
                <form onSubmit={saveEdit} className="grid gap-3 sm:grid-cols-3">
                  <Field label="Day">
                    <select className={SELECT_CLASS} value={editDay} onChange={(e) => setEditDay(Number(e.target.value))}>
                      {DAY_NAMES.map((name, i) => (
                        <option key={i} value={i}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="From">
                    <Input type="time" required value={editStart} onChange={(e) => setEditStart(e.target.value)} />
                  </Field>
                  <Field label="To">
                    <Input type="time" required value={editEnd} onChange={(e) => setEditEnd(e.target.value)} />
                  </Field>
                  <div className="flex gap-2 sm:col-span-3">
                    <Button type="submit" size="sm" disabled={submitting}>
                      Save
                    </Button>
                    <Button type="button" size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                      Cancel
                    </Button>
                  </div>
                </form>
              </li>
            ) : (
              <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <p className="text-sm">
                  <span className="block font-medium sm:inline-block sm:w-24">{DAY_NAMES[r.dayOfWeek]}</span>
                  <span className="text-muted-foreground tabular-nums">
                    {minutesToLabel(r.startMinutes)} – {minutesToLabel(r.endMinutes)}
                  </span>
                </p>
                <div className="flex shrink-0 gap-1">
                  <Button size="icon-sm" variant="ghost" aria-label={`Edit ${DAY_NAMES[r.dayOfWeek]}`} onClick={() => startEdit(r)}>
                    <Pencil />
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Remove ${DAY_NAMES[r.dayOfWeek]}`}
                    className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => deleteRule(r)}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </li>
            ),
          )}
        </ul>
      )}

      <form onSubmit={addRule} className="grid gap-3 sm:grid-cols-3">
        <Field label="Day">
          <select className={SELECT_CLASS} value={dayOfWeek} onChange={(e) => setDayOfWeek(Number(e.target.value))}>
            {DAY_NAMES.map((name, i) => (
              <option key={i} value={i}>
                {name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="From">
          <Input type="time" required value={start} onChange={(e) => setStart(e.target.value)} />
        </Field>
        <Field label="To">
          <Input type="time" required value={end} onChange={(e) => setEnd(e.target.value)} />
        </Field>
        <Button type="submit" disabled={submitting} className="sm:col-span-3 sm:w-fit">
          <Plus /> Add hours
        </Button>
      </form>
      {error && <p className="-mt-3 text-sm text-destructive">{error}</p>}
    </div>
  );
}
