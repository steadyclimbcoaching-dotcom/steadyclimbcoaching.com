"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function AcknowledgeFailureButton({ id }: { id: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function acknowledge() {
    setBusy(true);
    await fetch(`/api/admin/notification-failures/${id}`, { method: "PATCH" });
    setBusy(false);
    router.refresh();
  }

  return (
    <button
      onClick={acknowledge}
      disabled={busy}
      className="admin-btn-danger shrink-0 px-3 py-1.5 font-body text-sm disabled:opacity-60"
    >
      {busy ? "…" : "Acknowledge"}
    </button>
  );
}
