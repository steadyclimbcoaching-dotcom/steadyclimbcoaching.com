"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export interface NoteView {
  id: number;
  body: string;
  authorRole: string;
  createdAt: string;
}

// Private trainer notes about one client — add, and delete with an inline
// two-step confirm (no browser dialog).
export default function ClientNotes({ email, notes }: { email: string; notes: NoteView[] }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<number | null>(null);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setSaving(true);
    setError(null);
    const res = await fetch("/api/admin/client-notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, body: text }),
    }).catch(() => null);
    setSaving(false);
    if (!res?.ok) {
      setError((await res?.json().catch(() => null))?.error ?? "Couldn't save the note — try again.");
      return;
    }
    setText("");
    router.refresh();
  }

  async function remove(id: number) {
    const res = await fetch(`/api/admin/client-notes/${id}`, { method: "DELETE" }).catch(() => null);
    setConfirmingId(null);
    if (!res?.ok) {
      setError("Couldn't delete that note — try again.");
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={add} className="grid gap-2">
        <label htmlFor="new-note" className="sr-only">
          New note
        </label>
        <textarea
          id="new-note"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          maxLength={5000}
          placeholder="e.g. Left shoulder tight overhead — regress pressing for now. Prefers early mornings."
          className="rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <div className="flex items-center gap-3">
          <Button type="submit" size="sm" disabled={saving || !text.trim()}>
            {saving ? "Saving…" : "Add note"}
          </Button>
          {error && <span className="text-sm text-destructive">{error}</span>}
        </div>
      </form>

      {notes.length === 0 ? (
        <p className="text-sm text-muted-foreground">No notes yet. Only you can see these — clients never do.</p>
      ) : (
        <ul className="flex flex-col divide-y">
          {notes.map((n) => (
            <li key={n.id} className="py-3 first:pt-0 last:pb-0">
              <p className="text-sm break-words whitespace-pre-line">{n.body}</p>
              <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                <span>
                  {new Date(n.createdAt).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}
                  {n.authorRole === "agency" ? " · agency" : ""}
                </span>
                {confirmingId === n.id ? (
                  <>
                    <button type="button" onClick={() => remove(n.id)} className="font-medium text-destructive underline underline-offset-2">
                      Confirm delete
                    </button>
                    <button type="button" onClick={() => setConfirmingId(null)} className="underline underline-offset-2">
                      Cancel
                    </button>
                  </>
                ) : (
                  <button type="button" onClick={() => setConfirmingId(n.id)} className="underline underline-offset-2 hover:text-foreground">
                    Delete
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
