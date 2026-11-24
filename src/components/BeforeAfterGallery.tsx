import TearSheetCard from "./TearSheetCard";
import Reveal from "./Reveal";
import { STOCK_PHOTOS } from "@/lib/stockPhotos";
import { DEFAULT_GALLERY_CONTENT, type GalleryContent } from "@/lib/sectionDefaults";

export default function BeforeAfterGallery({ content = DEFAULT_GALLERY_CONTENT }: { content?: GalleryContent }) {
  // No client stories yet (placeholders removed until Richard has real
  // results) — show just the progress-marker list, without the "here's what
  // they turned into" heading that introduces the stories.
  const hasStories = content.entries.length > 0;

  return (
    <section className="px-6 py-16 sm:py-20 lg:px-12">
      <div className="mx-auto max-w-5xl">
        {/* "Reel" vs "real" plays as a homophone said out loud, not just on
            the page — landing the "no curated highlight reel" honesty the
            whole section is built on. Centered to match the
            section-heading convention used in PainPoint/Booking/Pricing. */}
        {hasStories && (
          <Reveal className="mx-auto max-w-2xl text-center">
            <h2 className="font-display text-3xl font-extrabold text-text-primary sm:text-4xl">{content.headline}</h2>
            <p className="mt-2 font-body text-text-secondary">{content.subhead}</p>
          </Reveal>
        )}

        {hasStories && (
          <div className="mt-12 flex flex-col gap-16">
            {content.entries.map((entry, i) => (
              <TearSheetCard
                key={i}
                entry={{
                  clientInitial: entry.clientInitial,
                  before: entry.before,
                  after: entry.after,
                  stat: {
                    value: entry.statValue,
                    suffix: entry.statSuffix,
                    label: entry.statLabel,
                  },
                  photo: entry.photoUrl || STOCK_PHOTOS.clientStories[i % STOCK_PHOTOS.clientStories.length],
                  isStockPhoto: !entry.photoUrl,
                }}
                reverse={i % 2 === 1}
              />
            ))}
          </div>
        )}

        <Reveal className={hasStories ? "mt-16 border-t border-text-muted/20 pt-12" : ""}>
          {hasStories ? (
            <p className="text-center font-display text-lg font-bold text-text-primary">{content.proofHeadline}</p>
          ) : (
            <h2 className="text-center font-display text-3xl font-extrabold text-text-primary sm:text-4xl">
              {content.proofHeadline}
            </h2>
          )}
          {/* Native bullets rather than a dash in its own flex cell, so the
              marker and text keep their space when copied. */}
          <ul className="mt-6 grid list-disc gap-3 pl-5 font-body text-text-secondary marker:text-accent sm:grid-cols-2 sm:gap-x-10">
            {content.progressMarkers.map((marker) => (
              <li key={marker}>{marker}</li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
