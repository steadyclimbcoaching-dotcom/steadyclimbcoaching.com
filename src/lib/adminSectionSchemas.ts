import { z } from "zod";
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
import { DEFAULT_PRICING_CONFIG } from "@/lib/pricingConfigShared";

// Data-driven admin editor — one generic form renderer
// (components/admin/content/SectionEditor.tsx) instead of nine bespoke
// editor components, since every section's fields reduce to the same
// handful of input shapes (text/textarea/number/string-list/object-list).
export type FieldSchema =
  | { key: string; type: "text"; label: string }
  | { key: string; type: "textarea"; label: string }
  | { key: string; type: "number"; label: string }
  | { key: string; type: "string-list"; label: string; exactLength?: number }
  | { key: string; type: "object-list"; label: string; itemFields: FieldSchema[] }
  | { key: string; type: "image"; label: string; recommendedSize: string };

export const SECTION_SCHEMAS: Record<string, FieldSchema[]> = {
  hero: [
    {
      key: "photoUrl",
      type: "image",
      label: "Photo",
      recommendedSize: "Portrait, 3:4 ratio — e.g. 1200×1600px",
    },
    { key: "headline", type: "text", label: "Headline" },
    { key: "ctaLabel", type: "text", label: "CTA button label" },
    {
      key: "planSteps",
      type: "string-list",
      label: "Simple Plan steps (exactly 3)",
      exactLength: 3,
    },
  ],
  pain_point: [
    { key: "frustrations", type: "string-list", label: "Frustration bullets" },
    { key: "empathyText", type: "textarea", label: "Empathy line" },
    { key: "authorityText", type: "textarea", label: "Authority line" },
  ],
  gallery: [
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
  testimonials: [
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
  roi_calculator: [
    { key: "headline", type: "text", label: "Headline" },
    { key: "subhead", type: "textarea", label: "Subhead" },
    { key: "sliderLabel", type: "textarea", label: "Slider label" },
    { key: "ctaLabel", type: "text", label: "CTA button label" },
  ],
  bio: [
    {
      key: "photoUrl",
      type: "image",
      label: "Photo",
      recommendedSize: "Portrait, 4:5 ratio — e.g. 1200×1500px",
    },
    { key: "headline", type: "text", label: "Headline" },
    { key: "identityText", type: "textarea", label: "Identity paragraph" },
    { key: "turningPointText", type: "textarea", label: "Turning-point paragraph" },
    { key: "certificationsHeadline", type: "text", label: "Certifications label" },
    { key: "certificationsText", type: "textarea", label: "Certifications" },
    { key: "philosophyHeadline", type: "text", label: "Philosophy heading" },
    {
      key: "philosophyParagraphs",
      type: "string-list",
      label: "Philosophy paragraphs (exactly 2)",
      exactLength: 2,
    },
  ],
  booking: [
    { key: "headline", type: "text", label: "Headline" },
    { key: "subhead", type: "textarea", label: "Subhead" },
    { key: "discoveryCallLabel", type: "text", label: "Free call — label" },
    { key: "discoveryCallSub", type: "text", label: "Free call — sub text" },
  ],
  pricing: [
    { key: "headline", type: "text", label: "Headline" },
    { key: "noteText", type: "textarea", label: "Note under the price" },
    { key: "ctaLabel", type: "text", label: "CTA button label" },
  ],
  pricing_config: [
    { key: "label", type: "text", label: "Session name" },
    { key: "amountCents", type: "number", label: "Price (cents — 15000 = $150)" },
    { key: "durationMinutes", type: "number", label: "Training session duration (minutes)" },
    { key: "discoveryCallDurationMinutes", type: "number", label: "Free call duration (minutes)" },
  ],
};

export const DEFAULT_CONTENT_BY_KEY: Record<string, unknown> = {
  hero: DEFAULT_HERO_CONTENT,
  pain_point: DEFAULT_PAIN_POINT_CONTENT,
  gallery: DEFAULT_GALLERY_CONTENT,
  testimonials: DEFAULT_TESTIMONIALS_CONTENT,
  roi_calculator: DEFAULT_ROI_CALCULATOR_CONTENT,
  bio: DEFAULT_BIO_CONTENT,
  booking: DEFAULT_BOOKING_CONTENT,
  pricing: DEFAULT_PRICING_CONTENT,
  pricing_config: DEFAULT_PRICING_CONFIG,
};

export const SECTION_LABELS: Record<string, string> = {
  hero: "Hero",
  pain_point: "Pain Point",
  gallery: "Client Transformations",
  testimonials: "Testimonials",
  roi_calculator: "ROI Calculator",
  bio: "Bio",
  booking: "Booking",
  pricing: "Pricing",
  pricing_config: "Pricing & Session Config",
};

function zodForField(field: FieldSchema): z.ZodTypeAny {
  switch (field.type) {
    case "text":
    case "textarea":
      return z.string();
    case "number":
      return z.number();
    case "image":
      return z.string().optional();
    case "string-list": {
      const base = z.array(z.string());
      return field.exactLength !== undefined ? base.length(field.exactLength) : base;
    }
    case "object-list":
      return z.array(
        z.object(Object.fromEntries(field.itemFields.map((f) => [f.key, zodForField(f)]))),
      );
  }
}

// Real per-field validation for a section's content, generated from the same
// SECTION_SCHEMAS the admin UI renders from — so a malformed save (wrong
// type, or the wrong count for a field like Hero's "exactly 3" plan steps)
// is rejected server-side instead of reaching the DB and breaking the public
// page render, which had no guard against that before this existed.
export function zodSchemaForSection(key: string): z.ZodTypeAny | null {
  const schema = SECTION_SCHEMAS[key];
  if (!schema) return null;
  return z.object(Object.fromEntries(schema.map((f) => [f.key, zodForField(f)])));
}
