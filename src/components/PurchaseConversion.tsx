"use client";

import { useEffect } from "react";
import { track } from "@/lib/track";

// Fires the paid-session conversion once per Stripe checkout. Remembered
// per browser so reloading the confirmation page doesn't count it twice;
// the checkout id also goes to Meta/TikTok as their dedupe key.
export default function PurchaseConversion({ id, value, currency }: { id: string; value: number; currency: string }) {
  useEffect(() => {
    const key = `rp_purchase_${id}`;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, "1");
    } catch {
      // Storage blocked (private mode) — still fire; the eventId dedupes vendor-side.
    }
    track("checkout_completed", { value, currency, eventId: id });
  }, [id, value, currency]);

  return null;
}
