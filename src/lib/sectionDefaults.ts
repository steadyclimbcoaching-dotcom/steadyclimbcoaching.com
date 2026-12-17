// Relative (not "@/") — e2e/global-setup.ts imports this file outside the
// app bundler, where the path alias may not resolve.
import { CERTIFICATIONS } from "./credentials";
import { IS_DEMO } from "./brand";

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
  headline: "Be who you were meant to be",
  ctaLabel: "Get your free strategy call",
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
    "Doing everything right and still feeling stuck?",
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
  headline: "Not reel progress — real progress",
  subhead:
    "They walked in lost and stuck. Showing up, one step at a time, turned them into this.",
  // Empty until Richard has real client results — the gallery shows only
  // the progress-marker list while there are no stories (BeforeAfterGallery).
  entries: [],
  proofHeadline: "You won't need the scale to know it's working",
  progressMarkers: [
    "Weight on the bar going up, session after session.",
    "Movements that used to hurt, done pain-free.",
    "Finishing a session with something left, not flat on the floor.",
    "Taking the stairs without a second thought.",
    "Showing up on the hard days, not just the easy ones.",
    "The way your clothes fit is changing.",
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
  headline: "Hear it from them",
  // Empty until Richard has real client reviews — the section renders
  // nothing while there are none (Testimonials.tsx).
  items: [],
};

export interface ROICalculatorContent {
  headline: string;
  subhead: string;
  sliderLabel: string;
  ctaLabel: string;
}

export const DEFAULT_ROI_CALCULATOR_CONTENT: ROICalculatorContent = {
  headline: "What would another year of staying the same actually cost you?",
  subhead: "Not just what you spend elsewhere — what staying on the same trajectory costs, a year from now.",
  sliderLabel: "What do you spend monthly on things that aren't moving you forward — takeout, an unused gym membership, subscriptions?",
  ctaLabel: "Get your free strategy call",
};

export interface BioContent {
  headline: string;
  // The About text, one entry per paragraph.
  paragraphs: string[];
  // Pre-November-2026 rows stored the About text as these two fields
  // instead — Bio.tsx still renders them when `paragraphs` is missing.
  identityText?: string;
  turningPointText?: string;
  certificationsHeadline: string;
  certificationsText: string;
  philosophyHeadline: string;
  philosophyParagraphs: [string, string];
  // Uploaded via /admin/content (Vercel Blob) — falls back to
  // STOCK_PHOTOS.bio (lib/stockPhotos.ts) when unset.
  photoUrl?: string;
}

export const DEFAULT_BIO_CONTENT: BioContent = {
  headline: "Why I coach",
  paragraphs: [
    IS_DEMO
      ? "I'm Sam Carter, founder of Northline Strength. I help busy people get stronger with a plan that fits their week, whether we train online or in person."
      : "I'm Richard Parkes, founder and head coach of Steady Climb Coaching. I work with people who want to get stronger without getting hurt, including clients coming back from knee replacements, ankle surgery, back pain and other setbacks.",
    "Every program starts with where your body is today, not where a template says it should be. We build strength step by step, adjust around injuries and busy schedules, and track progress so you can see it.",
    "I coach a small number of clients online, wherever they are, so each one gets my full attention.",
  ],
  certificationsHeadline: "Certifications & qualifications",
  // One certification per line — Bio.tsx renders multiple lines as a list.
  certificationsText: CERTIFICATIONS.map((c) => c.name).join("\n"),
  philosophyHeadline: "How every program is built",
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
  headline: "Book a session",
  subhead: "Pick what works, and let’s go from there.",
  discoveryCallLabel: "Free strategy call",
  discoveryCallSub: "15-min · no pressure",
};

export interface RateItem {
  label: string;
  price: string;
  detail: string;
}

export interface PricingContent {
  headline: string;
  noteText: string;
  ctaLabel: string;
  // Only shown when no packages are listed — otherwise the packages
  // block's own call button already offers the free call.
  freeCallPrompt: string;
  freeCallCtaLabel: string;
  // Says which format the prices are for.
  ratesScope: string;
  // Packages and plans shown under the bookable single session. These are
  // arranged on the free strategy call, not paid for on the site — only the
  // single session (pricing_config) goes through Stripe.
  ratesHeadline: string;
  rates: RateItem[];
  ratesNote: string;
}

export const DEFAULT_PRICING_CONTENT: PricingContent = {
  headline: "Be who you were meant to be",
  noteText: "Choose an open time. Payment is collected when you confirm your slot.",
  ctaLabel: "Pick your time",
  freeCallPrompt: "Not ready to commit yet?",
  freeCallCtaLabel: "Start with a free 15-min strategy call",
  ratesScope: "All coaching is online.",
  ratesHeadline: "Packages and plans",
  rates: [
    { label: "1 session a week", price: "$550/month", detail: "4–5 sessions" },
    { label: "2 sessions a week", price: "$850/month", detail: "8–9 sessions" },
    { label: "3 sessions a week", price: "$1,200/month", detail: "12–13 sessions" },
    { label: "Program + weekly check-ins", price: "$300/month", detail: "No live sessions" },
  ],
  ratesNote: "We'll set up a package together on your free 15-min strategy call.",
};
