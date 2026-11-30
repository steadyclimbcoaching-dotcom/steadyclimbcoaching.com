import Hero from "@/components/Hero";
import PainPoint from "@/components/PainPoint";
import BeforeAfterGallery from "@/components/BeforeAfterGallery";
import Testimonials from "@/components/Testimonials";
import ROICalculator from "@/components/ROICalculator";
import Bio from "@/components/Bio";
import Booking from "@/components/Booking";
import Pricing from "@/components/Pricing";
import {
  DEFAULT_HERO_CONTENT,
  DEFAULT_PAIN_POINT_CONTENT,
  DEFAULT_GALLERY_CONTENT,
  DEFAULT_TESTIMONIALS_CONTENT,
  DEFAULT_ROI_CALCULATOR_CONTENT,
  DEFAULT_BIO_CONTENT,
  DEFAULT_BOOKING_CONTENT,
  DEFAULT_PRICING_CONTENT,
} from "@/lib/sectionDefaults";
import { zodSchemaForFields, type FieldSchema } from "@/lib/fieldSchema";
import { STOCK_PHOTOS } from "@/lib/stockPhotos";
import { z } from "zod";

export interface BlockVariant {
  key: string;
  label: string;
}

export interface BlockDefinition {
  label: string;
  // Loosely typed at this dynamic-registry boundary on purpose — matches
  // this codebase's existing precedent (ObjectRecord, DEFAULT_CONTENT_BY_KEY
  // in the pre-existing adminSectionSchemas.ts) rather than fighting
  // TypeScript's prop variance across a heterogeneous registry. Booking and
  // Pricing additionally receive a `pricing` prop this type doesn't
  // declare — see renderBlock() in app/page.tsx, the one place that needs
  // to know that.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- see comment above
  component: React.ComponentType<any>;
  schema: FieldSchema[];
  defaultContent: unknown;
  variants?: BlockVariant[];
}

export const BLOCK_REGISTRY: Record<string, BlockDefinition> = {
  hero: {
    label: "Hero",
    component: Hero,
    defaultContent: DEFAULT_HERO_CONTENT,
    schema: [
      {
        key: "photoUrl",
        type: "image",
        label: "Photo",
        recommendedSize: "Portrait, 3:4 ratio — e.g. 1200×1600px",
        defaultUrl: STOCK_PHOTOS.hero,
      },
      { key: "headline", type: "text", label: "Headline" },
      { key: "ctaLabel", type: "text", label: "CTA button label" },
      { key: "planSteps", type: "string-list", label: "Simple Plan steps (exactly 3)", exactLength: 3 },
    ],
  },
  pain_point: {
    label: "Pain Point",
    component: PainPoint,
    defaultContent: DEFAULT_PAIN_POINT_CONTENT,
    schema: [
      { key: "frustrations", type: "string-list", label: "Frustration bullets" },
      { key: "empathyText", type: "textarea", label: "Empathy line" },
      { key: "authorityText", type: "textarea", label: "Authority line" },
    ],
  },
  gallery: {
    label: "Client Transformations",
    component: BeforeAfterGallery,
    defaultContent: DEFAULT_GALLERY_CONTENT,
    schema: [
      { key: "headline", type: "text", label: "Headline" },
      { key: "subhead", type: "textarea", label: "Subhead" },
      {
        key: "entries",
        type: "object-list",
        label: "Client stories",
        itemFields: [
          {
            key: "photoUrl",
            type: "image",
            label: "Photo",
            recommendedSize: "Portrait, 4:5 ratio — e.g. 1200×1500px",
            defaultUrls: STOCK_PHOTOS.clientStories,
          },
          { key: "clientInitial", type: "text", label: "Client name" },
          { key: "before", type: "textarea", label: "Before" },
          { key: "after", type: "textarea", label: "After" },
          { key: "statValue", type: "number", label: "Stat number" },
          { key: "statSuffix", type: "text", label: "Stat suffix (e.g. \" weeks\", \"%\")" },
          { key: "statLabel", type: "text", label: "Stat label" },
        ],
      },
      { key: "proofHeadline", type: "text", label: "Proof list headline" },
      { key: "progressMarkers", type: "string-list", label: "Non-scale progress markers" },
    ],
  },
  testimonials: {
    label: "Testimonials",
    component: Testimonials,
    defaultContent: DEFAULT_TESTIMONIALS_CONTENT,
    schema: [
      { key: "headline", type: "text", label: "Headline" },
      {
        key: "items",
        type: "object-list",
        label: "Testimonials",
        itemFields: [
          { key: "quote", type: "textarea", label: "Quote" },
          { key: "name", type: "text", label: "Name" },
          { key: "beat", type: "text", label: "Emotional beat (Fear-led / Frustration-led / Success-led)" },
        ],
      },
    ],
  },
  roi_calculator: {
    label: "ROI Calculator",
    component: ROICalculator,
    defaultContent: DEFAULT_ROI_CALCULATOR_CONTENT,
    schema: [
      { key: "headline", type: "text", label: "Headline" },
      { key: "subhead", type: "textarea", label: "Subhead" },
      { key: "sliderLabel", type: "textarea", label: "Slider label" },
      { key: "ctaLabel", type: "text", label: "CTA button label" },
    ],
  },
  bio: {
    label: "Bio",
    component: Bio,
    defaultContent: DEFAULT_BIO_CONTENT,
    schema: [
      {
        key: "photoUrl",
        type: "image",
        label: "Photo",
        recommendedSize: "Portrait, 4:5 ratio — e.g. 1200×1500px",
        defaultUrl: STOCK_PHOTOS.bio,
      },
      { key: "headline", type: "text", label: "Headline" },
      { key: "paragraphs", type: "string-list", label: "About paragraphs" },
      { key: "certificationsHeadline", type: "text", label: "Certifications label" },
      { key: "certificationsText", type: "textarea", label: "Certifications" },
      { key: "philosophyHeadline", type: "text", label: "Philosophy heading" },
      { key: "philosophyParagraphs", type: "string-list", label: "Philosophy paragraphs (exactly 2)", exactLength: 2 },
    ],
  },
  booking: {
    label: "Booking",
    component: Booking,
    defaultContent: DEFAULT_BOOKING_CONTENT,
    schema: [
      { key: "headline", type: "text", label: "Headline" },
      { key: "subhead", type: "textarea", label: "Subhead" },
      { key: "discoveryCallLabel", type: "text", label: "Free call — label" },
      { key: "discoveryCallSub", type: "text", label: "Free call — sub text" },
    ],
  },
  pricing: {
    label: "Pricing",
    component: Pricing,
    defaultContent: DEFAULT_PRICING_CONTENT,
    schema: [
      { key: "headline", type: "text", label: "Headline" },
      { key: "noteText", type: "textarea", label: "Note under the price" },
      { key: "ctaLabel", type: "text", label: "CTA button label" },
      { key: "ratesScope", type: "text", label: "Which format these prices are for" },
      { key: "freeCallPrompt", type: "text", label: "Free call — lead-in line (only shown with no packages)" },
      { key: "freeCallCtaLabel", type: "text", label: "Free call — link label (only shown with no packages)" },
      { key: "ratesHeadline", type: "text", label: "Packages — heading" },
      {
        key: "rates",
        type: "object-list",
        label: "Packages and plans (set up on the free call)",
        itemFields: [
          { key: "label", type: "text", label: "Name" },
          { key: "price", type: "text", label: "Price (e.g. \"$550/month\")" },
          { key: "detail", type: "text", label: "Detail (optional)" },
        ],
      },
      { key: "ratesNote", type: "textarea", label: "Packages — note" },
    ],
  },
};

// Real per-field validation for a block instance's content, generated from
// the same schema the admin editor renders from — a malformed save is
// rejected server-side instead of reaching the DB and breaking the public
// render.
export function zodSchemaForBlock(blockType: string): z.ZodTypeAny | null {
  const def = BLOCK_REGISTRY[blockType];
  if (!def) return null;
  return zodSchemaForFields(def.schema);
}
