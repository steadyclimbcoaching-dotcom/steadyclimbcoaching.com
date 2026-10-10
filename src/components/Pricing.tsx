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
  const freeCallPrompt = content.freeCallPrompt ?? DEFAULT_PRICING_CONTENT.freeCallPrompt;
  const freeCallCtaLabel = content.freeCallCtaLabel ?? DEFAULT_PRICING_CONTENT.freeCallCtaLabel;

  return (
    <section className="px-6 py-16 sm:py-20 lg:px-12">
      <Reveal className="mx-auto max-w-md text-center">
        <h2 className="font-display text-3xl font-extrabold text-text-primary sm:text-4xl">
          {content.headline}
        </h2>

        <div className="mt-8 border border-accent p-6 text-left">
          <h3 className="font-display text-lg font-bold text-text-primary">
            {pricing.label} ({pricing.durationMinutes} min)
          </h3>
          <p className="mt-1 font-display text-2xl font-extrabold text-accent">
            ${pricing.amountCents / 100}
          </p>
          <p className="mt-2 font-body text-xs text-text-muted">{content.noteText}</p>
          <a
            href={BOOK_SESSION_HASH}
            className="mt-4 inline-flex w-full items-center justify-center rounded-sm bg-accent px-4 py-3 font-display text-sm font-bold text-accent-text"
          >
            {content.ctaLabel}
          </a>
        </div>

        {/* The closing block is where hesitant visitors decide — keep the
            no-cost first step on offer here, not just the paid session.
            Rows saved before these fields existed fall back to defaults. */}
        <p className="mt-6 font-body text-sm text-text-secondary">
          {freeCallPrompt}{" "}
          <a
            href={BOOK_CALL_HASH}
            className="font-semibold text-accent underline underline-offset-4 hover:text-text-primary"
          >
            {freeCallCtaLabel}
          </a>
        </p>
      </Reveal>
    </section>
  );
}
