"use client";

import { useState } from "react";

interface BlockedDate {
  id: number;
  date: string;
  reason: string | null;
}

export default function BlockedDatesEditor({
  initialBlockedDates,
}: {
  initialBlockedDates: BlockedDate[];
}) {
  const [dates, setDates] = useState(initialBlockedDates);
  const [date, setDate] = useState("");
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
        body: JSON.stringify({ date, reason: reason || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to add");
        return;
      }
      setDates((prev) => [...prev, data.blockedDate].sort((a, b) => a.date.localeCompare(b.date)));
      setDate("");
      setReason("");
    } finally {
      setSubmitting(false);
    }
  }

  async function removeBlockedDate(id: number) {
    if (!window.confirm("Unblock this date?")) return;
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
          <p className="py-4 font-body text-text-muted">No blocked dates.</p>
        )}
        {dates.map((d) => (
          <div key={d.id} className="flex items-center justify-between py-3">
            <p className="font-body text-text-secondary">
              {d.date}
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
          Block date
        </button>
      </form>
      {error && <p className="mt-2 font-body text-sm text-destructive">{error}</p>}
    </div>
  );
}
