"use client";

import { firePixelConversion } from "@/lib/pixelEvents";

const SESSION_KEY = "rp_session_id";

function getSessionId(): string {
  let id = sessionStorage.getItem(SESSION_KEY);
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem(SESSION_KEY, id);
  }
  return id;
}

type EventType =
  | "visitor"
  | "booking_started"
  | "booking_completed"
  | "questionnaire_submitted"
  | "checkout_started"
  | "checkout_completed"
  | "chatbot_email_captured";

// Website-only funnel analytics (Admin Dashboard, prompt.md) — bot-filtering
// happens server-side (lib/botFilter.ts), this just fires the beacon. Skipped
// in development so local testing doesn't pollute real funnel numbers.
export function track(eventType: EventType, metadata?: Record<string, unknown>) {
  // Ad-platform conversions (no-op unless the visitor opted in and that
  // vendor's script loaded) — independent of the first-party beacon below.
  if (eventType === "checkout_started" || eventType === "booking_completed" || eventType === "checkout_completed") {
    firePixelConversion(eventType, {
      value: typeof metadata?.value === "number" ? metadata.value : undefined,
      currency: typeof metadata?.currency === "string" ? metadata.currency : undefined,
      eventId: typeof metadata?.eventId === "string" ? metadata.eventId : undefined,
    });
  }
  if (process.env.NODE_ENV === "development") return;
  if (typeof window === "undefined") return;

  const payload = JSON.stringify({
    eventType,
    sessionId: getSessionId(),
    metadata,
  });

  if (navigator.sendBeacon) {
    navigator.sendBeacon(
      "/api/track",
      new Blob([payload], { type: "application/json" }),
    );
  } else {
    fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true,
    }).catch(() => {});
  }
}
