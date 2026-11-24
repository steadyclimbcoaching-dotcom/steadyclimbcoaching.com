"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";

export default function StatCounter({
  value,
  suffix = "",
  label,
}: {
  value: number;
  suffix?: string;
  label: string;
}) {
  const numberRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = numberRef.current;
    if (!el) return;

    // Reduced-motion: skip the count-up and keep the real value.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // The server HTML carries the real value (below), so the stat is right
    // without JS, in link previews and when copied; only once the tween is
    // set up does it drop to 0 to count up on scroll.
    el.textContent = `0${suffix}`;
    const counter = { n: 0 };
    const tween = gsap.to(counter, {
      n: value,
      duration: 1.4,
      ease: "power2.out",
      snap: { n: 1 },
      onUpdate: () => {
        el.textContent = `${Math.round(counter.n)}${suffix}`;
      },
      scrollTrigger: {
        trigger: el,
        start: "top 85%",
        once: true,
      },
    });

    return () => {
      tween.scrollTrigger?.kill();
      tween.kill();
    };
  }, [value, suffix]);

  return (
    <div className="flex flex-col items-start">
      {/* Neon Orange, not Electric Blue — per Brand Identity in prompt.md,
          Electric Blue is reserved for client-portal charts only (Phase 3);
          "key stat callouts" are explicitly listed as a Neon Orange use case. */}
      <span
        ref={numberRef}
        className="font-display text-5xl font-extrabold text-accent sm:text-6xl"
      >
        {`${value}${suffix}`}
      </span>
      <span className="mt-1 font-body text-xs tracking-wide text-text-muted uppercase">
        {label}
      </span>
    </div>
  );
}
