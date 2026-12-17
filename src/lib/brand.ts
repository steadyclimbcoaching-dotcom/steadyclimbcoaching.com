// The practice brand, per site. NEXT_PUBLIC_SITE_PROFILE picks one at build
// time; unset means Steady Climb, so the live site needs no new setting.
// "demo" is the made-up trainer on the public demo site: a fictional
// business with sample data, never a real person.
//
// Relative imports only: e2e/global-setup.ts loads this outside the bundler.

export type SiteProfile = "steadyclimb" | "demo";

export const SITE_PROFILE: SiteProfile = process.env.NEXT_PUBLIC_SITE_PROFILE === "demo" ? "demo" : "steadyclimb";

/** The public demo: sample data, no real payments or emails, one-click admin. */
export const IS_DEMO = SITE_PROFILE === "demo";

export interface Brand {
  name: string;
  shortName: string;
  initials: string;
  tagline: string;
  /** Full name of the coach, shown in the bio, emails and structured data. */
  founder: string;
  /** What the admin calls the coach ("Richard hasn't…", "sign in with Richard's account"). */
  ownerFirstName: string;
  founderTitle: string;
  serviceArea: string;
  phone: string;
  phoneHref: string;
  email: string;
  socials: { instagram?: string; facebook?: string; x?: string };
  /** The contracting party on the legal pages. */
  legalOperator: string;
  contactEmail: string;
}

const PROFILES: Record<SiteProfile, Brand> = {
  // Richard stays named personally (bio, photos, email sign-off, JSON-LD
  // founder); the practice is what the site, footer, admin and search
  // results present.
  steadyclimb: {
    name: "Steady Climb Coaching",
    shortName: "Steady Climb",
    initials: "SC",
    tagline: "Be who you were meant to be",
    founder: "Richard Parkes",
    ownerFirstName: "Richard",
    founderTitle: "Founder & Head Coach",
    serviceArea: "Online coaching, wherever you are",
    phone: "(508) 901-7196",
    phoneHref: "tel:+15089017196",
    email: "mrrsparkes@gmail.com",
    socials: {
      instagram: "https://www.instagram.com/steadyclimbcoaching/",
      facebook: "https://www.facebook.com/profile.php?id=61597436965643",
      x: "https://x.com/stdyclimbcoach",
    },
    legalOperator: "Richard Parkes (sole proprietor)",
    contactEmail: "info@steadyclimbcoaching.com",
  },
  // Fictional. 555-01xx numbers and example.com addresses are reserved for
  // made-up use, so nothing here reaches a real person.
  demo: {
    name: "Northline Strength",
    shortName: "Northline",
    initials: "NS",
    tagline: "Stronger, one week at a time",
    founder: "Sam Carter",
    ownerFirstName: "Sam",
    founderTitle: "Founder & Coach",
    serviceArea: "Online and in person",
    phone: "(212) 555-0142",
    phoneHref: "tel:+12125550142",
    email: "sam@example.com",
    socials: {},
    legalOperator: "Northline Strength (a fictional demo business)",
    contactEmail: "hello@example.com",
  },
};

export const BRAND: Brand = PROFILES[SITE_PROFILE];

// Display name on outgoing email ("Steady Climb Coaching <hello@…>") —
// leaves an address that already carries a display name untouched.
export function withSenderName(address: string): string {
  return address.includes("<") ? address : `${BRAND.name} <${address}>`;
}
