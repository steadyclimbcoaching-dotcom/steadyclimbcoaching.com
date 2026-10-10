// Relative (not "@/") — e2e/global-setup.ts imports this file outside the
// app bundler, where the path alias may not resolve.
import { CERTIFICATIONS } from "./credentials";

// Every homepage section's content type + fallback default, in one plain
// module with no "use client" directive. These used to live inside each
// component file, but importing a named const (not the component itself)
// from a "use client" module into a server-only file
// (lib/adminSectionSchemas.ts) resolved to `undefined` at runtime for
// Hero/ROICalculator/Booking specifically — a real bundler boundary gotcha,
// not a typo. Centralizing here means every consumer (the component itself,
// page.tsx, the admin schema/editor) reads the exact same reference.

export interface HeroContent {
  headline: string;
  ctaLabel: string;
  planSteps: [string, string, string];
  // Uploaded via /admin/content (Vercel Blob) — falls back to
  // STOCK_PHOTOS.hero (lib/stockPhotos.ts) when unset.
  photoUrl?: string;
}

export const DEFAULT_HERO_CONTENT: HeroContent = {
  headline: "Be who you were meant to be.",
  ctaLabel: "Get Your Free Strategy Call",
  planSteps: ["Get your free strategy call", "Get your custom plan", "Start training"],
};

export interface PainPointContent {
  frustrations: string[];
  empathyText: string;
  authorityText: string;
}

export const DEFAULT_PAIN_POINT_CONTENT: PainPointContent = {
  frustrations: [
    "Lost in a program built for someone else's body, not yours?",
    "Doing everything right and still feel stuck?",
    "Tired of doing it alone, just hoping it's working?",
  ],
  empathyText:
    "I know what it feels like to be lost and stuck, putting in real effort with nothing to show for it. That's why you won't be figuring this out alone — we're in it together, every step, until you get where you're going.",
  authorityText: "I've helped people find their way out of exactly that.",
};

export interface GalleryEntryContent {
  clientInitial: string;
  before: string;
  after: string;
  statValue: number;
  statSuffix: string;
  statLabel: string;
  // Uploaded via /admin/content (Vercel Blob) — falls back to
  // STOCK_PHOTOS.clientStories[i] (lib/stockPhotos.ts) when unset.
  photoUrl?: string;
}

export interface GalleryContent {
  headline: string;
  subhead: string;
  entries: GalleryEntryContent[];
  proofHeadline: string;
  progressMarkers: string[];
}

export const DEFAULT_GALLERY_CONTENT: GalleryContent = {
  headline: "Not reel progress — real progress.",
  subhead:
    "They walked in lost and stuck. This is what showing up, one step up the hill at a time, turned them into.",
  entries: [
    {
      clientInitial: "Ben Rosen",
      before: "was lost, watching a body that could do less every year with no idea where to even start.",
      after: "trains three mornings a week and builds the week around it, not the other way around.",
      statValue: 8,
      statSuffix: " weeks",
      statLabel: "to pain-free squat",
    },
    {
      clientInitial: "Katarzyna Wolski",
      before: "had four different gym programs and felt completely alone figuring out if any of them would actually work.",
      after: "finally has a plan built around them, with someone actually in their corner — and has stuck with it longer than all four combined.",
      statValue: 14,
      statSuffix: " months",
      statLabel: "trained consistently",
    },
    {
      clientInitial: "Tyler Brooks",
      before: "was doing everything right and still felt stuck, unsure a trainer would ever actually listen.",
      after: "shows up proud, not just showing up.",
      statValue: 32,
      statSuffix: "%",
      statLabel: "strength gain",
    },
  ],
  proofHeadline: "You won't need the scale to know it's working.",
  progressMarkers: [
    "Weight on the bar going up, session after session.",
    "Movements that used to hurt, done pain-free.",
    "Finishing a session with something left, not flat on the floor.",
    "Taking the stairs without a second thought.",
    "Showing up on the hard days, not just the easy ones.",
    "The way your clothes fit, changing.",
    "Compliments you didn't ask for.",
    "Waking up rested, not just waking up.",
  ],
};

export interface TestimonialItem {
  quote: string;
  name: string;
  beat: string;
}

export interface TestimonialsContent {
  headline: string;
  items: TestimonialItem[];
}

export const DEFAULT_TESTIMONIALS_CONTENT: TestimonialsContent = {
  headline: "Hear it from them.",
  items: [
    {
      beat: "Fear-led",
      quote:
        "I kept telling myself I'd start 'next year' — another year of that would have cost me more than money.",
      name: "Ari, 41",
    },
    {
      beat: "Frustration-led",
      quote:
        "I'd tried three other programs that ignored my old knee injury. This was the first plan actually built around it.",
      name: "Nina, 47",
    },
    {
      beat: "Success-led",
      quote:
        "I don't just look different — I show up different. That's the part nobody warned me about.",
      name: "Jake, 29",
    },
  ],
};

export interface ROICalculatorContent {
  headline: string;
  subhead: string;
  sliderLabel: string;
  ctaLabel: string;
}

export const DEFAULT_ROI_CALCULATOR_CONTENT: ROICalculatorContent = {
  headline: "What's another year the same actually cost you?",
  subhead: "Not just what you spend elsewhere — what staying on the same trajectory costs, a year from now.",
  sliderLabel: "What do you spend monthly on things that aren't moving you forward — takeout, an unused gym membership, subscriptions?",
  ctaLabel: "Get Your Free Strategy Call",
};

export interface BioContent {
  headline: string;
  identityText: string;
  turningPointText: string;
  certificationsHeadline: string;
  certificationsText: string;
  philosophyHeadline: string;
  philosophyParagraphs: [string, string];
  // Uploaded via /admin/content (Vercel Blob) — falls back to
  // STOCK_PHOTOS.bio (lib/stockPhotos.ts) when unset.
  photoUrl?: string;
}

export const DEFAULT_BIO_CONTENT: BioContent = {
  headline: "Why I coach.",
  identityText:
    "I'm a husband, a father to two beautiful girls, and — in whatever time's left over — a hobbyist trader.",
  turningPointText:
    'The reason I coach isn\'t complicated. Staying healthy was never about how I looked — it was about staying around for my family, not just present, but actually there, at full strength, for a long time. That\'s the whole philosophy, really: "This is what it takes."',
  certificationsHeadline: "Certifications & Qualifications",
  // One certification per line — Bio.tsx renders multiple lines as a list.
  certificationsText: CERTIFICATIONS.map((c) => c.name).join("\n"),
  philosophyHeadline: "How every program is built.",
  philosophyParagraphs: [
    "There's an old story about a wrestler named Milo, who started carrying a newborn calf on his shoulders every day. As the calf grew, so did he — a little more weight than yesterday, never more than he could actually carry — until he was carrying a full-grown bull. He didn't get there in one heroic session. He got there by showing up for the small version, every day, and letting the load grow with him.",
    "That's progressive overload, and it's the whole method: a little more than yesterday, built around wherever you're actually starting from — not a program that assumes you're already carrying the bull.",
  ],
};

export interface BookingContent {
  headline: string;
  subhead: string;
  discoveryCallLabel: string;
  discoveryCallSub: string;
}

export const DEFAULT_BOOKING_CONTENT: BookingContent = {
  headline: "Book a Session",
  subhead: "Pick what works, and let’s go from there.",
  discoveryCallLabel: "Free Strategy Call",
  discoveryCallSub: "15 min · no pressure",
};

export interface PricingContent {
  headline: string;
  noteText: string;
  ctaLabel: string;
  freeCallPrompt: string;
  freeCallCtaLabel: string;
}

export const DEFAULT_PRICING_CONTENT: PricingContent = {
  headline: "Become the person you were always meant to be.",
  noteText: "Pick a time that's actually open first — payment is collected when you confirm your slot.",
  ctaLabel: "Pick your time",
  freeCallPrompt: "Not ready to commit yet?",
  freeCallCtaLabel: "Start with a free 15-min strategy call",
};
