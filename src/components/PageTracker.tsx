"use client";

import { useEffect } from "react";
import { track } from "@/lib/track";

export default function PageTracker() {
  useEffect(() => {
    track("visitor");
  }, []);

  return null;
}
