"use client";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

// Free GSAP core + ScrollTrigger only (Visual Design Direction, prompt.md) —
// no SplitText plugin, which sits behind the paid Club GreenSock tier.
// Word-splitting for the headline stagger is done via a manual DOM split
// (see splitWords below), not gsap.SplitText.
if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

export { gsap, ScrollTrigger };

/** Splits text content into one <span> per word for a manual stagger reveal. */
export function splitWords(text: string): string[] {
  return text.split(" ");
}
