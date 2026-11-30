import { DEFAULT_PRICING_CONFIG, type PricingConfig } from "@/lib/pricingConfigShared";
import { DEFAULT_PRICING_CONTENT, type PricingContent } from "@/lib/sectionDefaults";
import Reveal from "./Reveal";
import { BOOK_CALL_HASH, BOOK_SESSION_HASH } from "@/lib/bookingLinks";

export default function Pricing({
  content = DEFAULT_PRICING_CONTENT,
  pricing = DEFAULT_PRICING_CONFIG,
}: {
  content?: PricingContent;
  pricing?: PricingConfig;
}) {
  // Rows saved before these fields existed fall back to defaults.
  const freeCallPrompt = content.freeCallPrompt ?? DEFAULT_PRICING_CONTENT.freeCallPrompt;
  const freeCallCtaLabel = content.freeCallCtaLabel ?? DEFAULT_PRICING_CONTENT.freeCallCtaLabel;
  const ratesScope = content.ratesScope ?? DEFAULT_PRICING_CONTENT.ratesScope;
  const ratesHeadline = content.ratesHeadline ?? DEFAULT_PRICING_CONTENT.ratesHeadline;
  const rates = content.rates ?? DEFAULT_PRICING_CONTENT.rates;
  const ratesNote = content.ratesNote ?? DEFAULT_PRICING_CONTENT.ratesNote;

  return (
    <section className="px-6 py-16 sm:py-20 lg:px-12">
      <Reveal className="mx-auto max-w-xl text-center">
        <h2 className="font-display text-3xl font-extrabold text-text-primary sm:text-4xl">{content.headline}</h2>
        {ratesScope && <p className="mt-3 font-body text-sm text-text-secondary">{ratesScope}</p>}

        {/* The one rate paid for on the site — price and duration come from
            pricing_config, the same row Stripe charges from. */}
        <div className="mt-8 border border-accent p-6 text-left">
          <div className="flex items-baseline justify-between gap-4">
            <h3 className="font-display text-lg font-bold text-text-primary">
              {pricing.label} ({pricing.durationMinutes}-min)
            </h3>
            <p className="font-display text-2xl font-extrabold text-accent">
              ${(pricing.amountCents / 100).toLocaleString("en-US")}
            </p>
          </div>
          <p className="mt-2 font-body text-xs text-text-muted">{content.noteText}</p>
          <a
            href={BOOK_SESSION_HASH}
            className="mt-4 inline-flex w-full items-center justify-center rounded-sm bg-accent px-4 py-3 font-display text-sm font-bold text-accent-text"
          >
            {content.ctaLabel}
          </a>
        </div>

        {/* Packages and plans are set up on the free call, not checked out
            here, so they get one shared call CTA rather than a button each. */}
        {rates.length > 0 && (
          <div className="mt-6 border border-text-muted/20 p-6 text-left">
            <h3 className="font-display text-lg font-bold text-text-primary">{ratesHeadline}</h3>
            <ul className="mt-4 divide-y divide-text-muted/15">
              {rates.map((rate) => (
                <li key={rate.label} className="flex items-baseline justify-between gap-4 py-3">
                  <span className="font-body text-text-primary">
                    {rate.label}
                    {rate.detail && <span className="block font-body text-xs text-text-muted">{rate.detail}</span>}
                  </span>
                  <span className="shrink-0 font-display font-bold text-accent">{rate.price}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 font-body text-xs text-text-muted">{ratesNote}</p>
            <a
              href={BOOK_CALL_HASH}
              className="mt-4 inline-flex w-full items-center justify-center rounded-sm border border-accent px-4 py-3 font-display text-sm font-bold text-accent hover:bg-accent hover:text-accent-text"
            >
              Book your free strategy call
            </a>
          </div>
        )}

        {/* With packages listed, their call button already offers the free
            call — a second prompt right under it would only repeat it. */}
        {rates.length === 0 && (
          <p className="mt-6 font-body text-sm text-text-secondary">
            {freeCallPrompt}{" "}
            <a
              href={BOOK_CALL_HASH}
              className="font-semibold text-accent underline underline-offset-4 hover:text-text-primary"
            >
              {freeCallCtaLabel}
            </a>
          </p>
        )}
      </Reveal>
    </section>
  );
}
