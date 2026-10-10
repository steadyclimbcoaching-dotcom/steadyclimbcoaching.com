"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// A small, hardcoded list of {value, label} rather than deriving from
// BLOCK_REGISTRY — importing the registry here would pull every section
// component's full implementation (Hero, PainPoint, etc.) into this small
// client component's bundle for no benefit, since only the label is ever
// needed client-side.
const BLOCK_TYPE_OPTIONS = [
  { value: "hero", label: "Hero" },
  { value: "pain_point", label: "Pain Point" },
  { value: "gallery", label: "Client Transformations" },
  { value: "testimonials", label: "Testimonials" },
  { value: "roi_calculator", label: "ROI Calculator" },
  { value: "bio", label: "Bio" },
  { value: "booking", label: "Booking" },
  { value: "pricing", label: "Pricing" },
];

export default function AddBlockButton() {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [blockType, setBlockType] = useState(BLOCK_TYPE_OPTIONS[0].value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function addBlock() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/admin/blocks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ blockType }),
    });
    setBusy(false);
    if (!res.ok) {
      setError("Failed to add block — please try again.");
      return;
    }
    setAdding(false);
    router.refresh();
  }

  if (!adding) {
    return (
      <button onClick={() => setAdding(true)} className="admin-btn-secondary px-4 py-2 font-body text-sm">
        + Add block
      </button>
    );
  }

  return (
    <div className="admin-card flex flex-wrap items-end gap-3 p-4">
      <label className="flex flex-col gap-1 font-body text-sm text-text-secondary">
        Block type
        <select className="input" value={blockType} onChange={(e) => setBlockType(e.target.value)}>
          {BLOCK_TYPE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      </label>
      <button
        onClick={addBlock}
        disabled={busy}
        className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
      >
        {busy ? "Adding…" : "Add"}
      </button>
      <button type="button" onClick={() => setAdding(false)} className="font-body text-sm text-text-muted">
        Cancel
      </button>
      {error && <p className="w-full font-body text-sm text-destructive">{error}</p>}
    </div>
  );
}
