import { z } from "zod";

// Shared between lib/blockRegistry.ts (page blocks) and
// lib/adminSectionSchemas.ts (pricing_config, the one remaining non-block
// admin-editable config) — the field-shape vocabulary and its Zod compiler
// don't belong to either one specifically.
export type FieldSchema =
  | { key: string; type: "text"; label: string }
  | { key: string; type: "textarea"; label: string }
  | { key: string; type: "number"; label: string }
  | { key: string; type: "string-list"; label: string; exactLength?: number }
  | { key: string; type: "object-list"; label: string; itemFields: FieldSchema[] }
  | {
      key: string;
      type: "image";
      label: string;
      recommendedSize: string;
      // Preview-only — never affects saved content. A single field (Hero,
      // Bio) uses defaultUrl; an object-list's shared itemFields entry
      // (Gallery) uses defaultUrls, cycled by array index the same way the
      // public component resolves its own stock-photo fallback.
      defaultUrl?: string;
      defaultUrls?: readonly string[];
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

export function zodSchemaForFields(fields: FieldSchema[]): z.ZodTypeAny {
  return z.object(Object.fromEntries(fields.map((f) => [f.key, zodForField(f)])));
}
