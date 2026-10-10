import {
  CONSENT_COOKIE,
  conversionCalls,
  parseConsent,
  type ConsentState,
  type ConversionData,
  type ConversionEvent,
} from "@/lib/marketingPixels";

// Browser side of the ad pixels: consent storage, and forwarding a
// conversion to whichever vendor scripts actually loaded. Every call is a
// no-op until the visitor has opted in.

export const CONSENT_CHANGE_EVENT = "rp-consent-change";
export const OPEN_CONSENT_EVENT = "rp-open-consent";
const CONSENT_MAX_AGE = 60 * 60 * 24 * 180; // re-ask after ~6 months

export function readConsent(): ConsentState {
  return typeof document === "undefined" ? "unset" : parseConsent(document.cookie);
}

export function writeConsent(state: "granted" | "denied") {
  const wasGranted = readConsent() === "granted";
  document.cookie = `${CONSENT_COOKIE}=${state}; path=/; max-age=${CONSENT_MAX_AGE}; samesite=lax`;
  // Withdrawing consent after scripts loaded: a loaded vendor script can't
  // be unloaded, so reload into a page that never starts them.
  if (wasGranted && state === "denied") {
    window.location.reload();
    return;
  }
  window.dispatchEvent(new Event(CONSENT_CHANGE_EVENT));
}

type Fn = (...args: unknown[]) => void;
type PixelWindow = Window & {
  dataLayer?: unknown[];
  fbq?: Fn;
  uetq?: unknown[] & { push: Fn };
  ttq?: { track: Fn };
};

const RETRY_MS = 250;
const RETRY_LIMIT = 20; // ~5s

// Vendor scripts are injected after hydration, so a conversion fired on
// mount (the purchase on /booking-confirmed) can arrive before e.g. fbq
// exists. Each vendor is retried briefly on its own until its global
// appears, rather than dropping the conversion.
function whenReady(check: () => boolean, send: () => void, attempt = 0) {
  if (check()) {
    try {
      send();
    } catch (err) {
      // A vendor script throwing must never break the booking flow.
      console.error("[pixels] conversion forward failed", err);
    }
  } else if (attempt < RETRY_LIMIT) {
    setTimeout(() => whenReady(check, send, attempt + 1), RETRY_MS);
  }
}

export function firePixelConversion(event: ConversionEvent, data: ConversionData = {}) {
  if (typeof window === "undefined" || readConsent() !== "granted") return;
  const w = window as PixelWindow;
  const calls = conversionCalls(event, data);
  // No "is this vendor configured" pre-check: on mount the vendor <script>
  // tags may not be in the DOM yet. An unconfigured vendor's global never
  // appears, so its retry just gives up quietly.
  whenReady(
    () => Array.isArray(w.dataLayer),
    () => w.dataLayer!.push(calls.gtm),
  );
  // eventID lets Meta/TikTok dedupe a purchase if the page is reloaded.
  whenReady(
    () => typeof w.fbq === "function",
    () => w.fbq!("track", calls.meta[0], calls.meta[1], data.eventId ? { eventID: data.eventId } : undefined),
  );
  whenReady(
    () => typeof w.ttq?.track === "function",
    () => w.ttq!.track(calls.tiktok[0], calls.tiktok[1], data.eventId ? { event_id: data.eventId } : undefined),
  );
  whenReady(
    () => w.uetq !== undefined,
    () => w.uetq!.push("event", calls.uet[0], calls.uet[1]),
  );
}
