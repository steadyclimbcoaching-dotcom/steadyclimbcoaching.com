"use client";

import { useEffect } from "react";
import { track } from "@/lib/track";
import { captureTrafficSource } from "@/lib/trafficSource";

export default function PageTracker() {
  useEffect(() => {
    // Where the visit came from (referring host + UTM tags) — powers the
    // dashboard's traffic-sources card.
    track("visitor", { ...captureTrafficSource(document.referrer, window.location.href) });
  }, []);

  return null;
}
