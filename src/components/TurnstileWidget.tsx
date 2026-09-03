"use client";

import { useEffect, useId, useRef } from "react";
import Script from "next/script";

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: string | HTMLElement,
        options: { sitekey: string; callback: (token: string) => void },
      ) => string;
    };
  }
}

// Cloudflare Turnstile (Locked Tech Decisions, prompt.md) — required on
// every form that writes to the DB or triggers an email.
export default function TurnstileWidget({
  onVerify,
}: {
  onVerify: (token: string) => void;
}) {
  const containerId = `turnstile-${useId().replace(/:/g, "")}`;
  const rendered = useRef(false);
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  useEffect(() => {
    if (rendered.current || !siteKey) return;

    const tryRender = () => {
      if (window.turnstile && !rendered.current) {
        window.turnstile.render(`#${containerId}`, {
          sitekey: siteKey,
          callback: onVerify,
        });
        rendered.current = true;
      }
    };

    const interval = setInterval(tryRender, 200);
    return () => clearInterval(interval);
  }, [containerId, onVerify, siteKey]);

  if (!siteKey) {
    return (
      <p className="font-body text-sm text-text-muted">
        [Turnstile not configured — set NEXT_PUBLIC_TURNSTILE_SITE_KEY]
      </p>
    );
  }

  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js"
        strategy="lazyOnload"
      />
      <div id={containerId} />
    </>
  );
}
