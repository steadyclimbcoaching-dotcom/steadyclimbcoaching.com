import { z } from "zod";
import { zodSchemaForFields, type FieldSchema } from "@/lib/fieldSchema";
import { DEFAULT_PRICING_CONFIG } from "@/lib/pricingConfigShared";

export type { FieldSchema };

// The one remaining non-block admin-editable config — session pricing —
// still lives in site_sections (not page_blocks), since it isn't page
// content. The 8 former section schemas now live in lib/blockRegistry.ts.
export const PRICING_CONFIG_SCHEMA: FieldSchema[] = [
  { key: "label", type: "text", label: "Session name" },
  { key: "amountCents", type: "number", label: "Price (cents — 15000 = $150)" },
  { key: "durationMinutes", type: "number", label: "Training session duration (minutes)" },
  { key: "discoveryCallDurationMinutes", type: "number", label: "Free call duration (minutes)" },
];

export const DEFAULT_PRICING_CONFIG_CONTENT = DEFAULT_PRICING_CONFIG;

export function zodSchemaForPricingConfig(): z.ZodTypeAny {
  return zodSchemaForFields(PRICING_CONFIG_SCHEMA);
}
