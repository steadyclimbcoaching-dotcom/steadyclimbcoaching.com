// Ad-platform pixels (Google via GTM, Meta, Microsoft UET + Clarity, X,
// TikTok). Each one is OFF until its env var holds a real ID, and none of
// them load until the visitor opts in through the consent banner
// (components/MarketingConsent.tsx) — ad pixels set third-party tracking
// cookies, unlike the site's own first-party funnel analytics.
//
// IDs are entered by the agency in /admin/settings (or set as env vars as a
// fallback) and interpolated into inline <script> snippets, so each is
// checked against its platform's exact format first — on save and again on
// read. A malformed value is dropped, never injected.

export interface PixelIds {
  gtm?: string; // Google Tag Manager container — Google Ads / GA4 tags are configured inside GTM
  meta?: string;
  uet?: string; // Microsoft Advertising UET tag
  clarity?: string; // Microsoft Clarity project
  x?: string;
  tiktok?: string;
}

export type PixelKey = keyof PixelIds;

// One definition per platform, shared by the env fallback, the admin
// Settings form (labels/help/placeholder) and server-side validation.
export const PIXEL_FIELDS: {
  key: PixelKey;
  env: string;
  pattern: RegExp;
  label: string;
  placeholder: string;
  help: string;
}[] = [
  {
    key: "gtm",
    env: "NEXT_PUBLIC_GTM_ID",
    pattern: /^GTM-[A-Z0-9]{4,12}$/,
    label: "Google Tag Manager container ID",
    placeholder: "GTM-XXXXXXX",
    help: "Tag Manager → Admin → Container ID. Add Google Ads / GA4 tags inside the container.",
  },
  {
    key: "meta",
    env: "NEXT_PUBLIC_META_PIXEL_ID",
    pattern: /^\d{10,20}$/,
    label: "Meta (Facebook/Instagram) Pixel ID",
    placeholder: "123456789012345",
    help: "Meta Events Manager → Data sources → your pixel → Dataset ID.",
  },
  {
    key: "uet",
    env: "NEXT_PUBLIC_MS_UET_TAG_ID",
    pattern: /^\d{5,12}$/,
    label: "Microsoft Advertising UET tag ID",
    placeholder: "187000000",
    help: "Microsoft Ads → Tools → UET tag → Tag ID.",
  },
  {
    key: "clarity",
    env: "NEXT_PUBLIC_MS_CLARITY_ID",
    pattern: /^[a-z0-9]{6,20}$/,
    label: "Microsoft Clarity project ID",
    placeholder: "abcd1234ef",
    help: "Clarity → Settings → Overview → Project ID.",
  },
  {
    key: "x",
    env: "NEXT_PUBLIC_X_PIXEL_ID",
    pattern: /^[a-z0-9]{4,12}$/,
    label: "X (Twitter) Pixel ID",
    placeholder: "o1abc",
    help: "X Ads → Tools → Events manager → Pixel ID.",
  },
  {
    key: "tiktok",
    env: "NEXT_PUBLIC_TIKTOK_PIXEL_ID",
    pattern: /^[A-Z0-9]{10,30}$/,
    label: "TikTok Pixel ID",
    placeholder: "C4ABCDEF1234567890",
    help: "TikTok Ads Manager → Assets → Events → Web events → Pixel ID.",
  },
];

export function isValidPixelId(key: PixelKey, value: string): boolean {
  const field = PIXEL_FIELDS.find((f) => f.key === key);
  return !!field && field.pattern.test(value);
}

export function readPixelIds(env: Record<string, string | undefined> = process.env): PixelIds {
  const ids: PixelIds = {};
  for (const { key, env: name, pattern } of PIXEL_FIELDS) {
    const value = env[name]?.trim();
    if (!value) continue;
    if (pattern.test(value)) ids[key] = value;
    else console.warn(`[pixels] ${name} doesn't look like a valid ID — ignored`);
  }
  return ids;
}

// Effective IDs: a value saved in admin Settings wins; otherwise the env
// var (kept as a fallback for anyone who set them in Vercel). Invalid
// stored values are skipped, never injected.
export function mergePixelIds(stored: Partial<Record<PixelKey, string>>, fromEnv: PixelIds): PixelIds {
  const ids: PixelIds = { ...fromEnv };
  for (const { key } of PIXEL_FIELDS) {
    const v = stored[key];
    if (v && isValidPixelId(key, v)) ids[key] = v;
  }
  return ids;
}

export function hasAnyPixel(ids: PixelIds): boolean {
  return Object.keys(ids).length > 0;
}

export const CONSENT_COOKIE = "rp_marketing_consent";
export type ConsentState = "granted" | "denied" | "unset";

export function parseConsent(cookieHeader: string): ConsentState {
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${CONSENT_COOKIE}=(granted|denied)`));
  return (match?.[1] as ConsentState) ?? "unset";
}

// Site funnel events → each platform's standard conversion event. Only the
// steps worth optimizing ads against are forwarded; plain page views come
// from each pixel's own base code.
export type ConversionEvent = "checkout_started" | "booking_completed" | "checkout_completed";

export interface ConversionData {
  value?: number;
  currency?: string;
  eventId?: string; // dedupe key (the Stripe checkout id for purchases)
}

export function conversionCalls(event: ConversionEvent, data: ConversionData = {}) {
  const money = data.value !== undefined ? { value: data.value, currency: (data.currency ?? "usd").toUpperCase() } : {};
  switch (event) {
    case "checkout_started":
      return {
        gtm: { event: "begin_checkout", ...money },
        meta: ["InitiateCheckout", money] as const,
        tiktok: ["InitiateCheckout", money] as const,
        uet: ["begin_checkout", {}] as const,
      };
    case "booking_completed": // free strategy call confirmed — the lead
      return {
        gtm: { event: "generate_lead" },
        meta: ["Lead", {}] as const,
        tiktok: ["SubmitForm", {}] as const,
        uet: ["generate_lead", {}] as const,
      };
    case "checkout_completed":
      return {
        gtm: { event: "purchase", ...money, transaction_id: data.eventId },
        meta: ["Purchase", money] as const,
        tiktok: ["CompletePayment", { ...money, content_type: "product" }] as const,
        uet: ["purchase", data.value !== undefined ? { revenue_value: data.value, currency: money.currency } : {}] as const,
      };
  }
}

// Standard vendor base snippets (from each platform's install docs). `id`
// has already passed readPixelIds' format check.
export function pixelSnippets(ids: PixelIds): { id: string; code: string }[] {
  const s: { id: string; code: string }[] = [];
  const q = (v: string) => JSON.stringify(v);
  if (ids.gtm)
    s.push({
      id: "px-gtm",
      code: `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer',${q(ids.gtm)});`,
    });
  if (ids.meta)
    s.push({
      id: "px-meta",
      code: `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init',${q(ids.meta)});fbq('track','PageView');`,
    });
  if (ids.uet)
    s.push({
      id: "px-uet",
      code: `(function(w,d,t,r,u){var f,n,i;w[u]=w[u]||[],f=function(){var o={ti:${q(ids.uet)},enableAutoSpaTracking:true};o.q=w[u],w[u]=new UET(o),w[u].push("pageLoad")},n=d.createElement(t),n.src=r,n.async=1,n.onload=n.onreadystatechange=function(){var s=this.readyState;s&&s!=="loaded"&&s!=="complete"||(f(),n.onload=n.onreadystatechange=null)},i=d.getElementsByTagName(t)[0],i.parentNode.insertBefore(n,i)})(window,document,"script","https://bat.bing.com/bat.js","uetq");`,
    });
  if (ids.clarity)
    s.push({
      id: "px-clarity",
      code: `(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script",${q(ids.clarity)});`,
    });
  if (ids.x)
    s.push({
      id: "px-x",
      code: `!function(e,t,n,s,u,a){e.twq||(s=e.twq=function(){s.exe?s.exe.apply(s,arguments):s.queue.push(arguments);},s.version='1.1',s.queue=[],u=t.createElement(n),u.async=!0,u.src='https://static.ads-twitter.com/uwt.js',a=t.getElementsByTagName(n)[0],a.parentNode.insertBefore(u,a))}(window,document,'script');twq('config',${q(ids.x)});`,
    });
  if (ids.tiktok)
    s.push({
      id: "px-tiktok",
      code: `!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie","holdConsent","revokeConsent","grantConsent"],ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e},ttq.load=function(e,n){var r="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=r,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};n=document.createElement("script");n.type="text/javascript",n.async=!0,n.src=r+"?sdkid="+e+"&lib="+t;e=document.getElementsByTagName("script")[0];e.parentNode.insertBefore(n,e)};ttq.load(${q(ids.tiktok)});ttq.page();}(window,document,'ttq');`,
    });
  return s;
}
