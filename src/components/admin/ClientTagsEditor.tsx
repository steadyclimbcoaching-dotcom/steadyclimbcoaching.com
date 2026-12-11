"use client";

import { useState } from "react";
import { Plus, Star, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const VIP = "VIP";

/** Tag chips; VIP gets the star. Shared by the client page and the Clients list. */
export function TagChip({ tag, onRemove, disabled }: { tag: string; onRemove?: () => void; disabled?: boolean }) {
  const vip = tag === VIP;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium",
        vip ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400" : "bg-muted/60",
      )}
    >
      {vip && <Star className="size-3 fill-current" aria-hidden />}
      {tag}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          disabled={disabled}
          className="-mr-0.5 rounded-full p-0.5 text-muted-foreground hover:bg-foreground/10 hover:text-foreground disabled:opacity-50"
          aria-label={`Remove ${tag}`}
        >
          <X className="size-3" />
        </button>
      )}
    </span>
  );
}

/** The client page's VIP star and tags. */
export default function ClientTagsEditor({
  email,
  initialTags,
  suggestions,
}: {
  email: string;
  initialTags: string[];
  /** Tags already used on other clients, to pick from. */
  suggestions: string[];
}) {
  const [tags, setTags] = useState(initialTags);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const vip = tags.includes(VIP);

  async function change(method: "POST" | "DELETE", tag: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/client-tags", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, tag }),
      });
      const data = (await res.json().catch(() => ({}))) as { tags?: string[]; error?: string };
      if (!res.ok || !data.tags) {
        setError(data.error ?? "Couldn't save. Try again.");
        return false;
      }
      setTags(data.tags);
      return true;
    } catch {
      setError("Couldn't save. Check your connection and try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add(tag: string) {
    if (await change("POST", tag)) {
      setDraft("");
      setOpen(false);
    }
  }

  const q = draft.trim().toLowerCase();
  const options = suggestions
    .filter((s) => s !== VIP && !tags.includes(s) && (!q || s.toLowerCase().includes(q)))
    .slice(0, 6);

  return (
    <div className="flex w-full flex-col items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={busy}
        aria-pressed={vip}
        onClick={() => change(vip ? "DELETE" : "POST", VIP)}
        className={cn(vip && "border-amber-500/50 text-amber-700 dark:text-amber-400")}
      >
        <Star className={cn(vip && "fill-current")} />
        {vip ? "VIP" : "Mark as VIP"}
      </Button>
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {tags
          .filter((t) => t !== VIP)
          .map((t) => (
            <TagChip key={t} tag={t} disabled={busy} onRemove={() => change("DELETE", t)} />
          ))}
        <Popover
          open={open}
          onOpenChange={(o) => {
            setOpen(o);
            if (o) {
              setDraft("");
              setError(null);
            }
          }}
        >
          <PopoverTrigger asChild>
            <button
              type="button"
              className="inline-flex items-center gap-1 rounded-full border border-dashed px-2 py-0.5 text-xs text-muted-foreground hover:border-foreground/40 hover:text-foreground"
            >
              <Plus className="size-3" />
              Add tag
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-64 p-3" align="center">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (draft.trim()) add(draft);
              }}
              className="flex flex-col gap-2"
            >
              <Input
                autoFocus
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="e.g. Mornings, Online"
                maxLength={24}
                aria-label="New tag"
                aria-invalid={!!error}
              />
              {options.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {options.map((s) => (
                    <button
                      key={s}
                      type="button"
                      disabled={busy}
                      onClick={() => add(s)}
                      className="rounded-full border bg-muted/60 px-2 py-0.5 text-xs hover:bg-muted"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
              {error && (
                <p className="text-xs text-destructive" role="alert">
                  {error}
                </p>
              )}
              <Button type="submit" size="sm" disabled={busy || !draft.trim()}>
                Add
              </Button>
            </form>
          </PopoverContent>
        </Popover>
      </div>
      {error && !open && (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
