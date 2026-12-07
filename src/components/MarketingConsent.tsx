"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Script from "next/script";
import { usePathname } from "next/navigation";
import { pixelSnippets, type PixelIds } from "@/lib/marketingPixels";
import { useMarketingIds } from "@/lib/useMarketingIds";
import { CONSENT_CHANGE_EVENT, OPEN_CONSENT_EVENT, readConsent, writeConsent } from "@/lib/pixelEvents";

// Who the visitor is actually agreeing to — only the configured platforms.
function platformList(ids: PixelIds) {
  const names = [
    ids.gtm && "Google",
    ids.meta && "Meta",
    (ids.uet || ids.clarity) && "Microsoft",
    ids.x && "X",
    ids.tiktok && "TikTok",
  ].filter(Boolean) as string[];
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0];
}

function subscribe(onChange: () => void) {
  window.addEventListener(CONSENT_CHANGE_EVENT, onChange);
  return () => window.removeEventListener(CONSENT_CHANGE_EVENT, onChange);
}

// Globals each vendor's base snippet defines once it has run.
function pixelsLoadedInThisDocument() {
  const w = window as unknown as Record<string, unknown>;
  return ["google_tag_manager", "fbq", "uetq", "clarity", "twq", "ttq"].some((k) => w[k] !== undefined);
}

// Opt-in gate for the ad pixels. Nothing third-party loads until the
// visitor clicks Accept; Decline is just as prominent and the choice can
// be changed any time from "Cookie settings" in the footer. Renders
// nothing at all when no pixel ID is configured.
export default function MarketingConsent() {
  // Server snapshot is "unset" but the banner only mounts after hydration
  // (see `mounted`), so server and client markup match.
  const consent = useSyncExternalStore(subscribe, readConsent, () => "unset" as const);
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const [reopened, setReopened] = useState(false);

  // "Cookie settings" in the footer reopens the banner.
  useEffect(() => {
    const open = () => setReopened(true);
    window.addEventListener(OPEN_CONSENT_EVENT, open);
    return () => window.removeEventListener(OPEN_CONSENT_EVENT, open);
  }, []);

  const pathname = usePathname();
  // Ad tracking is for the public marketing site only — never the admin.
  const isAdmin = pathname.startsWith("/admin");

  // Safety net: a pixel loaded on a public page keeps running in that
  // document, and several (Meta, GA4, Clarity, TikTok) record client-side
  // route changes on their own. If this document ever reaches /admin
  // without a full page load, reload it, so the admin always starts in a
  // fresh document with no third-party scripts. No link or redirect does
  // this today; this keeps a future one from leaking admin views.
  useEffect(() => {
    if (isAdmin && pixelsLoadedInThisDocument()) window.location.reload();
  }, [isAdmin]);
  // IDs come from /admin/settings (env vars as fallback), read at runtime.
  const ids = useMarketingIds(!isAdmin);
  if (isAdmin || !ids) return null;
  const snippets = pixelSnippets(ids);
  if (snippets.length === 0) return null;

  const showBanner = mounted && (consent === "unset" || reopened);
  const choose = (state: "granted" | "denied") => {
    setReopened(false);
    writeConsent(state);
  };

  return (
    <>
      {consent === "granted" &&
        snippets.map((s) => (
          <Script key={s.id} id={s.id} strategy="afterInteractive" dangerouslySetInnerHTML={{ __html: s.code }} />
        ))}

      {showBanner && (
        <div
          role="dialog"
          aria-label="Cookie preferences"
          className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-xl border border-text-muted/30 bg-canvas p-5 shadow-2xl sm:inset-x-6"
        >
          <p className="font-body text-sm text-text-secondary">
            We&rsquo;d like to use advertising cookies ({platformList(ids)}) to measure which ads bring people
            here. They stay off unless you accept. You can change this any time under
            &ldquo;Cookie settings&rdquo;.{" "}
            <a href="/privacy-policy" className="text-text-primary underline underline-offset-4">
              Privacy policy
            </a>
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => choose("denied")}
              className="rounded-sm border border-text-muted/60 px-4 py-2.5 font-display text-sm font-bold text-text-primary hover:border-text-primary"
            >
              Decline
            </button>
            <button
              type="button"
              onClick={() => choose("granted")}
              className="rounded-sm bg-accent px-4 py-2.5 font-display text-sm font-bold text-accent-text"
            >
              Accept
            </button>
          </div>
        </div>
      )}
    </>
  );
}
