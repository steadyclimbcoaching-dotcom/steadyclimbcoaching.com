"use client";

import { useSyncExternalStore } from "react";
import type { PixelIds } from "@/lib/marketingPixels";

// Fetched once per page load and shared by every caller (the consent
// banner and the footer's "Cookie settings" link). null = still loading.
let ids: PixelIds | null = null;
let started = false;
const listeners = new Set<() => void>();

function load() {
  if (started) return;
  started = true;
  fetch("/api/marketing-config")
    .then((r) => (r.ok ? r.json() : { ids: {} }))
    .then((d: { ids?: PixelIds }) => (ids = d.ids ?? {}))
    .catch(() => (ids = {}))
    .finally(() => listeners.forEach((l) => l()));
}

export function useMarketingIds(enabled = true): PixelIds | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      if (enabled) load();
      return () => listeners.delete(cb);
    },
    () => ids,
    () => null,
  );
}
