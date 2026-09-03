import Image from "next/image";
import { STOCK_PHOTOS } from "@/lib/stockPhotos";
import Reveal from "./Reveal";
import { DEFAULT_BIO_CONTENT, type BioContent } from "@/lib/sectionDefaults";

export default function Bio({
  content = DEFAULT_BIO_CONTENT,
}: {
  content?: BioContent;
}) {
  return (
    <section className="px-6 py-24 sm:py-32 lg:px-12">
      <div className="mx-auto grid max-w-5xl gap-12 lg:grid-cols-12 lg:items-center">
        <Reveal className="lg:col-span-5" y={16}>
          <div className="relative aspect-[4/5] w-full overflow-hidden bg-base">
            <Image
              src={content.photoUrl || STOCK_PHOTOS.bio}
              alt={
                content.photoUrl
                  ? "Richard Parkes"
                  : "Richard Parkes — stock placeholder pending real photography"
              }
              fill
              sizes="(min-width: 1024px) 40vw, 100vw"
              className="object-cover grayscale-[15%] contrast-125"
            />
          </div>
        </Reveal>

        <Reveal className="lg:col-span-7" delay={0.15}>
          <h2 className="font-display text-3xl font-extrabold text-text-primary sm:text-4xl">
            {content.headline}
          </h2>
          <p className="mt-6 font-body text-lg leading-relaxed text-text-secondary">
            {content.identityText}
          </p>
          <p className="mt-4 font-body text-lg leading-relaxed text-text-secondary">
            {content.turningPointText}
          </p>

          {/* Certifications — the authority half of Guide status alongside
              the empathy line in PainPoint.tsx (Messaging, prompt.md).
              Competitor research (alexengelsfitness.com) confirmed real
              trainers lean on this hard. */}
          <div className="mt-8">
            <p className="font-body text-sm font-semibold tracking-wide text-text-muted uppercase">
              {content.certificationsHeadline}
            </p>
            <p className="mt-2 font-body text-text-secondary">
              {content.certificationsText}
            </p>
          </div>

          <h3 className="mt-10 font-display text-xl font-bold text-text-primary">
            {content.philosophyHeadline}
          </h3>
          {content.philosophyParagraphs.map((p, i) => (
            <p key={i} className="mt-4 font-body text-lg leading-relaxed text-text-secondary">
              {p}
            </p>
          ))}
        </Reveal>
      </div>
    </section>
  );
}
