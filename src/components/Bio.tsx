import Image from "next/image";
import { STOCK_PHOTOS } from "@/lib/stockPhotos";
import Reveal from "./Reveal";
import { BRAND } from "@/lib/brand";
import { LEGAL } from "@/lib/legal";
import { DEFAULT_BIO_CONTENT, type BioContent } from "@/lib/sectionDefaults";

export default function Bio({
  content = DEFAULT_BIO_CONTENT,
}: {
  content?: BioContent;
}) {
  const paragraphs =
    content.paragraphs ?? [content.identityText, content.turningPointText].filter((p): p is string => Boolean(p));
  const certifications = content.certificationsText
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <section className="px-6 py-16 sm:py-20 lg:px-12">
      <div className="mx-auto grid max-w-5xl gap-12 lg:grid-cols-12 lg:items-start">
        <Reveal className="lg:sticky lg:top-12 lg:col-span-5" y={16}>
          <div className="relative aspect-[4/5] w-full overflow-hidden bg-canvas">
            <Image
              src={content.photoUrl || STOCK_PHOTOS.bio}
              alt={
                content.photoUrl
                  ? "Richard Parkes"
                  : "Athlete in a hooded top, face hidden"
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
          <p className="mt-2 font-body text-sm font-semibold tracking-wide text-accent uppercase">
            {BRAND.founder} · {BRAND.founderTitle}, {BRAND.name}
          </p>
          {paragraphs.map((p, i) => (
            <p
              key={i}
              className={`${i === 0 ? "mt-6" : "mt-4"} font-body text-lg leading-relaxed text-text-secondary`}
            >
              {p}
            </p>
          ))}

          <p className="mt-6 font-body text-text-secondary">
            <a href={BRAND.phoneHref} className="font-semibold text-accent hover:text-text-primary">
              {BRAND.phone}
            </a>
            <span aria-hidden="true" className="mx-3 text-text-muted">
              ·
            </span>
            <a href={`mailto:${LEGAL.contactEmail}`} className="font-semibold text-accent hover:text-text-primary">
              {LEGAL.contactEmail}
            </a>
          </p>

          {/* Certifications — the authority half of Guide status alongside
              the empathy line in PainPoint.tsx (Messaging, prompt.md).
              Competitor research (alexengelsfitness.com) confirmed real
              trainers lean on this hard. */}
          <div className="mt-8">
            <p className="font-body text-sm font-semibold tracking-wide text-text-muted uppercase">
              {content.certificationsHeadline}
            </p>
            {/* One per line reads as a list; older single-line text (and any
                admin edit written as a sentence) still renders as a paragraph. */}
            {certifications.length > 1 ? (
              <ul className="mt-3 grid list-disc gap-2 pl-5 font-body text-text-secondary marker:text-accent sm:grid-cols-2 sm:gap-x-10">
                {certifications.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 font-body text-text-secondary">{content.certificationsText}</p>
            )}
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
