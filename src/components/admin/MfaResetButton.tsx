"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { BRAND } from "@/lib/brand";

// Two clicks (no browser confirm dialog): "Reset" arms it, "Confirm reset"
// does it.
export default function MfaResetButton() {
  const router = useRouter();
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function reset() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/admin/settings/mfa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: "client" }),
    });
    setBusy(false);
    setArmed(false);
    if (!res.ok) return setError("Couldn't reset. Please try again.");
    router.refresh();
  }

  return (
    <div className="flex flex-col items-start gap-2">
      {armed ? (
        <div className="flex gap-2">
          <Button size="sm" variant="destructive" disabled={busy} onClick={reset}>
            {busy ? "Resetting…" : "Confirm reset"}
          </Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => setArmed(false)}>
            Cancel
          </Button>
        </div>
      ) : (
        <Button size="sm" variant="outline" onClick={() => setArmed(true)}>
          Reset {BRAND.ownerFirstName}&rsquo;s two-step sign-in
        </Button>
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
