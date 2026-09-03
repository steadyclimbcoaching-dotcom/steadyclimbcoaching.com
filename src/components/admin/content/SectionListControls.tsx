"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function SectionListControls({
  sectionKey,
  visible,
  canMoveUp,
  canMoveDown,
}: {
  sectionKey: string;
  visible: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function toggleVisible() {
    setBusy(true);
    await fetch(`/api/admin/sections/${sectionKey}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visible: !visible }),
    });
    setBusy(false);
    router.refresh();
  }

  async function move(direction: "up" | "down") {
    setBusy(true);
    await fetch(`/api/admin/sections/${sectionKey}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ direction }),
    });
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={() => move("up")}
        disabled={busy || !canMoveUp}
        aria-label="Move up"
        className="font-body text-sm text-text-secondary disabled:opacity-30"
      >
        ↑
      </button>
      <button
        onClick={() => move("down")}
        disabled={busy || !canMoveDown}
        aria-label="Move down"
        className="font-body text-sm text-text-secondary disabled:opacity-30"
      >
        ↓
      </button>
      <button
        onClick={toggleVisible}
        disabled={busy}
        className={`rounded-sm border px-3 py-1 font-body text-xs ${
          visible
            ? "border-text-muted/30 text-text-secondary"
            : "border-accent/50 text-accent"
        }`}
      >
        {visible ? "Hide" : "Show"}
      </button>
    </div>
  );
}
