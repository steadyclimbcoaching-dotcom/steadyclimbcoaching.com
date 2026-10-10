// Traffic-source capture (client) and classification (dashboard). Kept as
// plain functions so both sides — and the tests — share one definition.

export interface RawTrafficSource {
  ref?: string; // referring hostname only — never the full URL (no paths/queries from other sites)
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
}

const MAX_LEN = 100;
const clip = (v: string | null | undefined) => (v ? v.trim().slice(0, MAX_LEN) || undefined : undefined);

// What PageTracker attaches to the "visitor" event. Internal navigation
// (referrer on this same host) counts as no referrer.
export function captureTrafficSource(referrer: string, currentUrl: string): RawTrafficSource {
  const url = new URL(currentUrl);
  let ref: string | undefined;
  try {
    const host = referrer ? new URL(referrer).hostname : "";
    if (host && host !== url.hostname) ref = clip(host);
  } catch {
    // Malformed referrer — treat as direct.
  }
  const out: RawTrafficSource = {
    ref,
    utm_source: clip(url.searchParams.get("utm_source")),
    utm_medium: clip(url.searchParams.get("utm_medium")),
    utm_campaign: clip(url.searchParams.get("utm_campaign")),
  };
  // Drop empty keys so a plain direct visit stores {}.
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined));
}

const KNOWN_HOSTS: [RegExp, string][] = [
  [/(^|\.)google\./, "Google"],
  [/(^|\.)bing\.com$/, "Bing"],
  [/(^|\.)duckduckgo\.com$/, "DuckDuckGo"],
  [/(^|\.)instagram\.com$/, "Instagram"],
  [/(^|\.)facebook\.com$|(^|\.)fb\.com$/, "Facebook"],
  [/(^|\.)tiktok\.com$/, "TikTok"],
  [/(^|\.)youtube\.com$|(^|\.)youtu\.be$/, "YouTube"],
  [/^t\.co$|(^|\.)x\.com$|(^|\.)twitter\.com$/, "X"],
  [/(^|\.)linkedin\.com$|^lnkd\.in$/, "LinkedIn"],
  [/(^|\.)reddit\.com$/, "Reddit"],
];

function titleCase(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// One display label per visit: an explicit UTM source wins (it's the most
// deliberate signal), then the referring site, else Direct. `metadata`
// null means the visit was recorded before source capture existed.
export function classifyTrafficSource(metadata: unknown): string {
  if (metadata === null || metadata === undefined) return "Not recorded";
  const m = metadata as RawTrafficSource;
  if (m.utm_source) {
    const known = KNOWN_HOSTS.find(([re]) => re.test(`${m.utm_source!.toLowerCase()}.com`));
    return known ? known[1] : titleCase(m.utm_source);
  }
  if (m.ref) {
    const host = m.ref.toLowerCase().replace(/^www\./, "");
    const known = KNOWN_HOSTS.find(([re]) => re.test(host));
    return known ? known[1] : host;
  }
  return "Direct";
}
