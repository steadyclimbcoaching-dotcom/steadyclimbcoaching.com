import { IS_DEMO } from "./brand";

// Richard's confirmed certifications (supplied by the user, 2026-10-09).
// The single source for both the Bio section's default text and the
// structured-data credentials in app/page.tsx. Credentials must
// never be invented (Content Dependencies, prompt.md) — add to this list
// only what Richard has actually confirmed.
const ISSA = "International Sports Sciences Association (ISSA)";

const RICHARD: { name: string; issuer?: string }[] = [
  { name: "ISSA Certified Personal Trainer (CPT)", issuer: ISSA },
  { name: "ISSA Strength and Conditioning Coach", issuer: ISSA },
  { name: "ISSA Nutrition Coach", issuer: ISSA },
  { name: "ISSA Exercise Therapy", issuer: ISSA },
  { name: "ISSA Corrective Exercise Specialist", issuer: ISSA },
  // Issuing body not confirmed (Red Cross / AHA / other) — don't name one until it is.
  { name: "CPR Certified" },
];

// The demo coach is fictional, so no issuer is named.
const DEMO: { name: string; issuer?: string }[] = [
  { name: "Certified Personal Trainer" },
  { name: "Strength and Conditioning Coach" },
  { name: "CPR and AED Certified" },
];

export const CERTIFICATIONS = IS_DEMO ? DEMO : RICHARD;
