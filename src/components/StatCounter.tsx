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

    // Reduced-motion: skip the count-up tween, but still land on the real
    // value — unlike a pure entrance animation, leaving this at its 0
    // fallback would be a genuine bug, not just a missing flourish.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.textContent = `${value}${suffix}`;
      return;
    }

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
        0{suffix}
      </span>
      <span className="mt-1 font-body text-xs tracking-wide text-text-muted uppercase">
        {label}
      </span>
    </div>
  );
}
