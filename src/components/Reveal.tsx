"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { gsap } from "@/lib/gsap";

// Reusable scroll-into-view reveal — the same fade+lift pattern already
// proven in TearSheetCard.tsx and Hero.tsx, extracted so the rest of the
// page (PainPoint, BeforeAfterGallery's intro/proof list, Testimonials,
// ROICalculator, Bio, Booking, Pricing) isn't just two animated islands in
// an otherwise static page. Transform/opacity only, per the CLS rule
// (Locked Tech Decisions, prompt.md); respects prefers-reduced-motion.
export default function Reveal({
  children,
  y = 24,
  duration = 0.7,
  delay = 0,
  className,
}: {
  children: ReactNode;
  y?: number;
  duration?: number;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    gsap.set(el, { opacity: 0, y });
    const tween = gsap.to(el, {
      opacity: 1,
      y: 0,
      duration,
      delay,
      ease: "power2.out",
      scrollTrigger: { trigger: el, start: "top 85%", once: true },
    });

    return () => {
      tween.scrollTrigger?.kill();
      tween.kill();
    };
  }, [y, duration, delay]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
