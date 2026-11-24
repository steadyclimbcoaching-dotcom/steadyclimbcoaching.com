// The practice brand — one place to rename it. Richard stays named
// personally (bio, photos, email sign-off, JSON-LD founder); the practice
// is what the site, footer, admin and search results present.
export const BRAND = {
  name: "Steady Climb Coaching",
  shortName: "Steady Climb",
  initials: "SC",
  tagline: "Be who you were meant to be",
  founder: "Richard Parkes",
  founderTitle: "Founder & Head Coach",
  // Where Richard coaches — shown in the hero, footer and JSON-LD.
  serviceArea: "In person in Manhattan and online anywhere",
  phone: "(508) 901-7196",
  phoneHref: "tel:+15089017196",
  email: "mrrsparkes@gmail.com",
} as const;

// Display name on outgoing email ("Steady Climb Coaching <hello@…>") —
// leaves an address that already carries a display name untouched.
export function withSenderName(address: string): string {
  return address.includes("<") ? address : `${BRAND.name} <${address}>`;
}
