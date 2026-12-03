"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { gsap } from "@/lib/gsap";
import StatCounter from "./StatCounter";

export interface TearSheetEntry {
  clientInitial: string;
  before: string;
  after: string;
  stat: { value: number; suffix?: string; label: string };
  photo: string;
  isStockPhoto: boolean;
}

// Torn tear-sheet/contact-sheet crop — the site's signature interaction
// (Visual Design Direction, prompt.md). The diagonal "THE TRANSFORMATION"
// stamp that used to sit on top was removed at the user's request; the
// torn-editorial clip-path treatment and scoreboard stat counter carry the
// signature look on their own now. Deliberately ONE photo per client story,
// not a before/after pair: the trainer has never collected before/after
// photos from clients — a real business constraint, not a content gap — so
// the "before → after" arc is carried by the written narrative and the
// stat, not a literal image comparison.
//
// `reverse` alternates the photo/text sides per entry (odd cards mirror the
// even ones) — the asymmetric editorial rhythm called for in Visual Design
// Direction, instead of every card being identically left-photo/right-text.
export default function TearSheetCard({
  entry,
  reverse = false,
}: {
  entry: TearSheetEntry;
  reverse?: boolean;
}) {
  const articleRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = articleRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // Client-story tear-sheet reveal (Locked Tech Decisions, prompt.md) —
    // transform/opacity only, never layout-triggering properties (CLS).
    gsap.set(el, { opacity: 0, y: 32 });
    const tween = gsap.to(el, {
      opacity: 1,
      y: 0,
      duration: 0.8,
      ease: "power2.out",
      scrollTrigger: { trigger: el, start: "top 85%", once: true },
    });

    return () => {
      tween.scrollTrigger?.kill();
      tween.kill();
    };
  }, []);

  return (
    <article
      ref={articleRef}
      className="relative grid gap-0 overflow-hidden bg-text-primary/[0.03] sm:grid-cols-5"
      style={{
        clipPath:
          "polygon(0% 2%, 3% 0%, 97% 1%, 100% 3%, 99% 97%, 96% 100%, 2% 99%, 1% 96%)",
      }}
    >
      <div
        className={`relative aspect-[4/5] overflow-hidden sm:col-span-2 sm:aspect-auto sm:min-h-80 ${
          reverse ? "sm:order-2" : "sm:order-1"
        }`}
      >
        <Image
          src={entry.photo}
          alt={
            entry.isStockPhoto
              ? "Client training session"
              : `${entry.clientInitial} — client story`
          }
          fill
          sizes="(min-width: 640px) 40vw, 100vw"
          // Crop toward the top: on desktop the photo box is wider than a
          // portrait shot, and a centred crop cut off the person's head.
          className="object-cover object-[50%_20%] contrast-125"
        />
      </div>

      <div
        className={`col-span-full flex flex-col gap-6 border-t border-text-muted/10 p-6 sm:col-span-3 sm:p-10 sm:border-t-0 lg:flex-row lg:items-center lg:justify-between ${
          reverse ? "sm:order-1 sm:border-r" : "sm:order-2 sm:border-l"
        }`}
      >
        <div className="max-w-md">
          <p className="font-body text-base text-text-secondary">
            <span className="font-semibold text-text-primary">
              Before:
            </span>{" "}
            {entry.before}
          </p>
          <p className="mt-2 font-body text-base italic text-text-primary">
            <span className="font-semibold not-italic">After:</span>{" "}
            {entry.after}
          </p>
          <p className="mt-3 font-body text-xs text-text-muted">
            — {entry.clientInitial}
          </p>
        </div>

        <StatCounter
          value={entry.stat.value}
          suffix={entry.stat.suffix}
          label={entry.stat.label}
        />
      </div>
    </article>
  );
}
