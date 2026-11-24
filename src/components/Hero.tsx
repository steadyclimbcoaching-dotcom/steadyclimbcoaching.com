"use client";

import { Fragment, useEffect, useRef } from "react";
import Image from "next/image";
import { gsap, splitWords } from "@/lib/gsap";
import { STOCK_PHOTOS } from "@/lib/stockPhotos";
import { DEFAULT_HERO_CONTENT, type HeroContent } from "@/lib/sectionDefaults";
import { BRAND } from "@/lib/brand";

export default function Hero({
  content = DEFAULT_HERO_CONTENT,
}: {
  content?: HeroContent;
}) {
  const rootRef = useRef<HTMLElement>(null);
  const wordRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const photoRef = useRef<HTMLDivElement>(null);
  const ctaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // The globals.css reduced-motion media query only catches CSS
    // transitions/animations — GSAP tweens need their own JS-level check
    // (see the comment there), otherwise this entrance still runs.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

      tl.set(wordRefs.current, { opacity: 0, y: 24 })
        .set(photoRef.current, { opacity: 0, y: 16 })
        .set(ctaRef.current, { opacity: 0, y: 16 })
        // Manual word-by-word stagger — no SplitText plugin (see lib/gsap.ts).
        .to(wordRefs.current, {
          opacity: 1,
          y: 0,
          duration: 0.6,
          stagger: 0.06,
        })
        .to(photoRef.current, { opacity: 1, y: 0, duration: 0.7 }, "-=0.3")
        .to(ctaRef.current, { opacity: 1, y: 0, duration: 0.5 }, "-=0.4");
    }, rootRef);

    return () => ctx.revert();
  }, []);

  const words = splitWords(content.headline);

  return (
    <section
      ref={rootRef}
      className="grain relative overflow-hidden px-6 pt-28 pb-20 sm:pt-36 sm:pb-20 lg:px-12"
    >
      <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-12 lg:items-end">
        {/* Headline — bleeds across the grid, not centered/boxed */}
        <div className="lg:col-span-8 lg:col-start-1">
          <h1 className="font-display text-[13vw] leading-[0.95] font-extrabold tracking-tight text-text-primary sm:text-[9vw] lg:text-[6.5vw]">
            {/* Real spaces between the word spans, not just margin — without
                them the headline copies, translates and reads aloud as one
                run-together word ("Bewhoyouweremeanttobe"). */}
            {words.map((word, i) => (
              <Fragment key={i}>
                {i > 0 && " "}
                <span
                  ref={(el) => {
                    wordRefs.current[i] = el;
                  }}
                  className="inline-block"
                >
                  {word}
                </span>
              </Fragment>
            ))}
          </h1>
          <p className="mt-6 font-body text-base text-text-secondary sm:text-lg">{BRAND.serviceArea}.</p>

          <div ref={ctaRef} className="mt-10">
            <a
              href="#book"
              className="inline-flex items-center rounded-sm bg-accent px-8 py-4 font-display text-base font-bold text-accent-text transition-transform hover:scale-[1.02]"
            >
              {content.ctaLabel}
            </a>

            {/* A Simple Plan, visibly near the primary CTA (Messaging, prompt.md) */}
            {/* The list's own numbering only — a typed "1." on top of it showed
                twice ("1. 1. Get your free strategy call") anywhere the native
                marker survives, e.g. when the page is copied. */}
            <ol className="mt-6 flex list-inside list-decimal flex-col gap-1 font-body text-sm text-text-secondary marker:text-accent sm:flex-row sm:gap-6">
              {content.planSteps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>
        </div>

        {/* Diagonally-cropped photo — bleeds against the headline, not boxed.
            Placeholder pending real trainer photography (Content Dependencies,
            prompt.md) — nothing placeholder may reach production. */}
        <div
          ref={photoRef}
          className="relative lg:col-span-4 lg:col-start-9 lg:row-start-1 lg:self-start"
        >
          <div
            className="relative aspect-[3/4] w-full overflow-hidden bg-canvas"
            style={{ clipPath: "polygon(12% 0, 100% 0, 100% 100%, 0 100%)" }}
          >
            <Image
              src={content.photoUrl || STOCK_PHOTOS.hero}
              alt={
                content.photoUrl
                  ? "Richard Parkes"
                  : "Black-and-white action shot of a strength workout"
              }
              fill
              sizes="(min-width: 1024px) 33vw, 100vw"
              className="object-cover grayscale-[15%] contrast-125"
              priority
            />
            {/* Blueprint-style crop marks, Electric Blue (Visual Design Direction) */}
            <div className="absolute top-4 left-4 h-6 w-6 border-t border-l border-accent-data/60" />
            <div className="absolute right-4 bottom-4 h-6 w-6 border-r border-b border-accent-data/60" />
          </div>
        </div>
      </div>
    </section>
  );
}
