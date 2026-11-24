"use client";

import { hasAnyPixel } from "@/lib/marketingPixels";
import { OPEN_CONSENT_EVENT } from "@/lib/pixelEvents";
import { useMarketingIds } from "@/lib/useMarketingIds";

// Footer link that reopens the consent banner, so a visitor can change
// their ad-cookie choice later (withdrawing must be as easy as giving it).
// Hidden while no pixel is configured — there'd be nothing to consent to.
// Brings its own footer separator, so none is left dangling when hidden.
export default function CookieSettingsButton() {
  const ids = useMarketingIds();
  if (!ids || !hasAnyPixel(ids)) return null;
  return (
    <>
      <span aria-hidden="true">·</span>
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event(OPEN_CONSENT_EVENT))}
        className="hover:text-text-secondary"
      >
        Cookie settings
      </button>
    </>
  );
}
