"use client";

import { useEffect, useState } from "react";
import { BOOK_CALL_HASH } from "@/lib/bookingLinks";
import { BRAND } from "@/lib/brand";

export interface NavLink {
  id: string; // section anchor on the homepage
  label: string;
}

// Site navigation: wordmark, section links, and the primary CTA. Transparent
// over the hero, solid once the page scrolls. The link for the section
// currently on screen gets the accent — the locked "active nav state" use of
// orange (Visual Design Direction, prompt.md). On phones the links collapse
// into a menu button.
export default function SiteHeader({ links }: { links: NavLink[] }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Highlight whichever linked section sits in the middle band of the viewport.
  useEffect(() => {
    const sections = links.map((l) => document.getElementById(l.id)).filter((el): el is HTMLElement => el !== null);
    if (sections.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, [links]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const solid = scrolled || open;

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-colors duration-300 ${
        solid ? "border-b border-text-muted/15 bg-canvas/90 backdrop-blur" : "bg-transparent"
      }`}
    >
      {/* Same padding-outside / max-width-inside nesting as the hero, so the
          wordmark lines up with the headline's left edge. */}
      <div className="px-6 lg:px-12">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between">
          <a
            href="#top"
            className="font-display text-sm font-bold tracking-wide text-text-primary"
            onClick={() => setOpen(false)}
          >
            {BRAND.shortName}
          </a>

          <nav aria-label="Main" className="hidden items-center gap-8 md:flex">
            {links.map((l) => (
              <a
                key={l.id}
                href={`#${l.id}`}
                aria-current={active === l.id ? "true" : undefined}
                className={`font-body text-sm transition-colors ${
                  active === l.id ? "text-accent" : "text-text-secondary hover:text-text-primary"
                }`}
              >
                {l.label}
              </a>
            ))}
            <a
              href={BOOK_CALL_HASH}
              className="rounded-sm bg-accent px-4 py-2 font-display text-xs font-bold text-accent-text"
            >
              Free Strategy Call
            </a>
          </nav>

          <button
            type="button"
            className="flex size-10 items-center justify-center text-text-primary md:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>

      {open && (
        <nav id="mobile-nav" aria-label="Main" className="border-t border-text-muted/15 px-6 pb-6 md:hidden">
          <ul className="flex flex-col">
            {links.map((l) => (
              <li key={l.id}>
                <a
                  href={`#${l.id}`}
                  onClick={() => setOpen(false)}
                  className="block border-b border-text-muted/10 py-4 font-display text-lg font-bold text-text-primary"
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
          <a
            href={BOOK_CALL_HASH}
            onClick={() => setOpen(false)}
            className="mt-5 flex w-full items-center justify-center rounded-sm bg-accent px-6 py-3 font-display text-sm font-bold text-accent-text"
          >
            Get Your Free Strategy Call
          </a>
        </nav>
      )}
    </header>
  );
}
