"use client";

import { LEGAL } from "@/lib/legal";
import { useEffect, useMemo, useState } from "react";
import { track } from "@/lib/track";
import MonthCalendar from "@/components/booking/MonthCalendar";
import Reveal from "@/components/Reveal";
import { DEFAULT_PRICING_CONFIG, type PricingConfig } from "@/lib/pricingConfigShared";
import { DEFAULT_BOOKING_CONTENT, type BookingContent } from "@/lib/sectionDefaults";
import type { MeetingFormat } from "@/lib/meetingFormat";
import { BOOK_CALL_HASH, BOOK_SESSION_HASH } from "@/lib/bookingLinks";
import { IS_DEMO } from "@/lib/brand";

type SessionType = "discovery_call" | "training_session";

interface DaySlots {
  date: string;
  slots: string[];
}

type VideoChoice = MeetingFormat;

// Self-built booking calendar (replaces the Calendly embed). The two
// session types have deliberately different flows:
// - training_session: full on-site month calendar + time picker, availability
//   is reserved (see api/booking) BEFORE Stripe Checkout is ever created.
// - discovery_call: no on-site time picker at all — the client submits just
//   their name/email and we email a curated shortlist of open times as
//   one-click confirm links (api/booking/request-call → /confirm-call).
export default function Booking({
  content = DEFAULT_BOOKING_CONTENT,
  pricing = DEFAULT_PRICING_CONFIG,
}: {
  content?: BookingContent;
  pricing?: PricingConfig;
}) {
  const [sessionType, setSessionType] = useState<SessionType | null>(null);
  const [providers, setProviders] = useState<{ zoom: boolean; googleMeet: boolean } | null>(null);

  useEffect(() => {
    fetch("/api/video-providers")
      .then((r) => r.json())
      .then(setProviders)
      .catch(() => setProviders({ zoom: false, googleMeet: false }));
  }, []);

  // Deep links from other blocks (e.g. Pricing) land here with the matching
  // session type already open. No element carries these ids, so the
  // browser won't scroll on its own — do it here.
  useEffect(() => {
    const hashToType: Record<string, SessionType> = {
      [BOOK_CALL_HASH]: "discovery_call",
      [BOOK_SESSION_HASH]: "training_session",
    };
    function applyHash() {
      const type = hashToType[window.location.hash];
      if (!type) return;
      setSessionType(type);
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      document.getElementById("book")?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
    }
    applyHash();
    window.addEventListener("hashchange", applyHash);
    return () => window.removeEventListener("hashchange", applyHash);
  }, []);

  const sessionTypeMeta: Record<SessionType, { label: string; sub: string }> = {
    discovery_call: { label: content.discoveryCallLabel, sub: content.discoveryCallSub },
    training_session: {
      label: pricing.label,
      sub: `${pricing.durationMinutes}-min · $${(pricing.amountCents / 100).toLocaleString("en-US")}`,
    },
  };

  return (
    <section id="book" className="px-6 py-16 sm:py-20 lg:px-12">
      <div className="mx-auto max-w-3xl">
        <Reveal className="text-center">
          <h2 className="font-display text-3xl font-extrabold text-text-primary sm:text-4xl">
            {content.headline}
          </h2>
          <p className="mt-3 font-body text-text-secondary">{content.subhead}</p>
        </Reveal>

        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {(Object.keys(sessionTypeMeta) as SessionType[]).map((type) => (
            <button
              key={type}
              onClick={() => setSessionType(type)}
              className={`border p-5 text-left font-body transition-colors ${
                sessionType === type
                  ? "border-accent bg-accent/10"
                  : "border-text-muted/20 hover:border-accent/50"
              }`}
            >
              <p className="font-display text-lg font-bold text-text-primary">
                {sessionTypeMeta[type].label}
              </p>
              <p className="mt-1 text-sm text-text-muted">
                {sessionTypeMeta[type].sub}
              </p>
            </button>
          ))}
        </div>

        {sessionType === "discovery_call" && <DiscoveryCallRequest providers={providers} />}
        {sessionType === "training_session" && <TrainingSessionBooking providers={providers} pricing={pricing} />}
      </div>
    </section>
  );
}

function DiscoveryCallRequest({
  providers,
}: {
  providers: { zoom: boolean; googleMeet: boolean } | null;
}) {
  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [videoChoice, setVideoChoice] = useState<VideoChoice>("online");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    track("booking_started");

    try {
      const res = await fetch("/api/booking/request-call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientName, clientEmail, videoProvider: videoChoice }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Something went wrong. Please try again.");
        return;
      }
      setSent(true);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (sent) {
    return (
      <div className="mt-10 border border-text-muted/20 p-6 text-center">
        <p className="font-display text-lg font-bold text-text-primary">
          Check your email.
        </p>
        <p className="mt-2 font-body text-text-secondary">
          We just sent {clientEmail} a few open times — click whichever works
          and you&rsquo;re booked.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-10 flex flex-col gap-4 border border-text-muted/20 p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-2 font-body text-sm text-text-secondary">
          Your name
          <input required className="input" value={clientName} onChange={(e) => setClientName(e.target.value)} />
        </label>
        <label className="flex flex-col gap-2 font-body text-sm text-text-secondary">
          Your email
          <input
            required
            type="email"
            className="input"
            value={clientEmail}
            onChange={(e) => setClientEmail(e.target.value)}
          />
        </label>
      </div>

      {providers && <MeetingOptions providers={providers} current={videoChoice} onChange={setVideoChoice} />}

      {error && <p className="font-body text-sm text-red-400">{error}</p>}

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex items-center justify-center rounded-sm bg-accent px-8 py-4 font-display text-base font-bold text-accent-text transition-transform hover:scale-[1.02] disabled:opacity-60"
      >
        {submitting ? "Sending…" : "Email me open times"}
      </button>
    </form>
  );
}

function TrainingSessionBooking({
  providers,
  pricing,
}: {
  providers: { zoom: boolean; googleMeet: boolean } | null;
  pricing: PricingConfig;
}) {
  const [days, setDays] = useState<DaySlots[] | null>(null);
  const [loadingDays, setLoadingDays] = useState(true); // starts true — the effect below fires on mount
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);

  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [videoChoice, setVideoChoice] = useState<VideoChoice>("online");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    track("booking_started");
    fetch("/api/availability?type=training_session")
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) setDays(data.days ?? []);
      })
      .catch(() => {
        if (!cancelled) {
          setDays([]);
          setError("Couldn't load availability — please try again.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingDays(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedDaySlots = useMemo(
    () => days?.find((d) => d.date === selectedDate)?.slots ?? [],
    [days, selectedDate],
  );

  async function submitBooking(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSlot) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "training_session",
          startTime: selectedSlot,
          clientName,
          clientEmail,
          videoProvider: videoChoice,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Something went wrong. Please try another time.");
        if (res.status === 409) {
          setSelectedSlot(null);
          fetch("/api/availability?type=training_session")
            .then((r) => r.json())
            .then((d) => setDays(d.days ?? []));
        }
        return;
      }

      if (data.status === "pending_payment" && data.checkoutUrl) {
        // Last on-site step before Stripe — the gap between this and a
        // completed payment is checkout abandonment on the dashboard.
        track("checkout_started", { value: pricing.amountCents / 100, currency: "usd" });
        window.location.href = data.checkoutUrl;
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mt-10 border border-text-muted/20 p-6">
      {loadingDays && <p className="font-body text-text-muted">Loading open times…</p>}

      {!loadingDays && days && days.length === 0 && (
        <p className="font-body text-text-muted">
          No open times in the next two weeks — check back soon or reach out directly.
        </p>
      )}

      {!loadingDays && days && days.length > 0 && (
        <div className="grid gap-6 sm:grid-cols-2">
          <MonthCalendar
            days={days}
            selectedDate={selectedDate}
            onSelectDate={(date) => {
              setSelectedDate(date);
              setSelectedSlot(null);
            }}
          />

          <div>
            <p className="font-display text-sm font-bold uppercase text-text-primary">
              Pick a time
            </p>
            {!selectedDate && (
              <p className="mt-3 font-body text-sm text-text-muted">Choose a day first.</p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {selectedDaySlots.map((slot) => (
                <button
                  key={slot}
                  onClick={() => setSelectedSlot(slot)}
                  className={`rounded-sm border px-3 py-2 font-body text-sm ${
                    selectedSlot === slot
                      ? "border-accent bg-accent text-accent-text"
                      : "border-text-muted/30 text-text-secondary hover:border-accent/50"
                  }`}
                >
                  {new Date(slot).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {selectedSlot && (
        <form onSubmit={submitBooking} className="mt-8 flex flex-col gap-4 border-t border-text-muted/20 pt-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-2 font-body text-sm text-text-secondary">
              Your name
              <input required className="input" value={clientName} onChange={(e) => setClientName(e.target.value)} />
            </label>
            <label className="flex flex-col gap-2 font-body text-sm text-text-secondary">
              Your email
              <input
                required
                type="email"
                className="input"
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
              />
            </label>
          </div>

          {providers && <MeetingOptions providers={providers} current={videoChoice} onChange={setVideoChoice} />}

          {error && <p className="font-body text-sm text-red-400">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center rounded-sm bg-accent px-8 py-4 font-display text-base font-bold text-accent-text transition-transform hover:scale-[1.02] disabled:opacity-60"
          >
            {submitting ? "Booking…" : IS_DEMO ? "Book it (the demo skips payment)" : "Continue to payment"}
          </button>
          <p className="font-body text-xs text-text-muted">
            Free to cancel or reschedule up to {LEGAL.cancellationNotice} before your session. After that, or if you miss
            it, the session is charged in full.{" "}
            <a href="/terms-of-service" className="underline underline-offset-2 hover:text-text-secondary">
              Terms
            </a>
          </p>
        </form>
      )}
    </div>
  );
}

// All coaching is online. With Zoom and/or Google Meet connected the client
// picks one and the link is created automatically; with neither, Richard
// emails the link himself ("online"), so there's nothing to choose.
function MeetingOptions({
  providers,
  current,
  onChange,
}: {
  providers: { zoom: boolean; googleMeet: boolean };
  current: VideoChoice;
  onChange: (v: VideoChoice) => void;
}) {
  const options = useMemo(() => {
    const list: { value: VideoChoice; label: string }[] = [];
    if (providers.zoom) list.push({ value: "zoom", label: "Zoom" });
    if (providers.googleMeet) list.push({ value: "google_meet", label: "Google Meet" });
    return list;
  }, [providers]);

  // Once providers load, preselect the first one so a booking never goes
  // through as the manual "online" fallback while a provider is connected.
  useEffect(() => {
    if (options.length > 0 && !options.some((o) => o.value === current)) onChange(options[0].value);
  }, [options, current, onChange]);

  if (options.length === 0) {
    return (
      <p className="font-body text-sm text-text-secondary">
        We&rsquo;ll meet online. I&rsquo;ll email you a video link before we meet.
      </p>
    );
  }

  return (
    <div>
      <p className="font-body text-sm text-text-secondary">We&rsquo;ll meet online. Which works for you?</p>
      <div className="mt-2 flex flex-wrap gap-3">
        {options.map((o) => (
          <VideoOption key={o.value} value={o.value} current={current} onChange={onChange} label={o.label} />
        ))}
      </div>
    </div>
  );
}

function VideoOption({
  value,
  current,
  onChange,
  label,
}: {
  value: VideoChoice;
  current: VideoChoice;
  onChange: (v: VideoChoice) => void;
  label: string;
}) {
  return (
    <label
      className={`cursor-pointer rounded-sm border px-3 py-2 font-body text-sm ${
        current === value
          ? "border-accent bg-accent/10 text-text-primary"
          : "border-text-muted/30 text-text-secondary"
      }`}
    >
      <input
        type="radio"
        name="videoChoice"
        value={value}
        checked={current === value}
        onChange={() => onChange(value)}
        className="sr-only"
      />
      {label}
    </label>
  );
}
