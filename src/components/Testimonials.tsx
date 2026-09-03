import Reveal from "./Reveal";
import { DEFAULT_TESTIMONIALS_CONTENT, type TestimonialsContent } from "@/lib/sectionDefaults";

export default function Testimonials({
  content = DEFAULT_TESTIMONIALS_CONTENT,
}: {
  content?: TestimonialsContent;
}) {
  return (
    <section className="px-6 py-20 sm:py-28 lg:px-12">
      <div className="mx-auto max-w-5xl">
        <Reveal>
          <h2 className="text-center font-display text-3xl font-extrabold text-text-primary sm:text-4xl">
            {content.headline}
          </h2>
        </Reveal>

        <div className="mt-12 grid gap-8 sm:grid-cols-3">
          {content.items.map((t, i) => (
            <Reveal key={t.name + t.beat} delay={i * 0.12}>
              <blockquote className="flex flex-col gap-4 border-t border-text-muted/20 pt-6">
                <p className="font-body text-lg text-text-primary italic">
                  &ldquo;{t.quote}&rdquo;
                </p>
                <footer className="font-body text-sm text-text-muted">
                  — {t.name}
                </footer>
              </blockquote>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
