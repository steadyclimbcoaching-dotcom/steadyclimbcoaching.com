"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function BlockListControls({
  blockId,
  visible,
}: {
  blockId: number;
  visible: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function toggleVisible() {
    setBusy(true);
    await fetch(`/api/admin/blocks/${blockId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visible: !visible }),
    });
    setBusy(false);
    router.refresh();
  }

  return (
    <button
      onClick={toggleVisible}
      disabled={busy}
      className={`rounded-sm border px-3 py-1 font-body text-xs ${
        visible ? "border-text-muted/30 text-text-secondary" : "border-accent/50 text-accent"
      }`}
    >
      {visible ? "Hide" : "Show"}
    </button>
  );
}
