import { BRAND } from "@/lib/brand";

// Facts the Privacy Policy and Terms of Service depend on. Values still in
// [brackets] are unconfirmed — LegalPage renders them highlighted so they
// can't slip through to launch unnoticed. Both pages are DRAFTS pending
// review by Richard's counsel (Cross-Cutting Requirements, prompt.md).
export const LEGAL = {
  businessName: BRAND.name,
  // The contracting party.
  operator: "Richard Parkes (sole proprietor)",
  contactEmail: "info@steadyclimbcoaching.com",
  // Optional — omitted from both pages while empty.
  mailingAddress: "",
  governingState: "New York",
  // Bump this whenever either page changes materially.
  effectiveDate: "October 11, 2026",
  cancellationNotice: "24 hours",
  minimumAge: 18,
  // Matches the questionnaire's consent checkbox wording.
  healthDataRetention: "for as long as we work together, plus 24 months",
  deletionDays: 30,
} as const;

export const isPlaceholder = (value: string) => value.startsWith("[") && value.endsWith("]");
