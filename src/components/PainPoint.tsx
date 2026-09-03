import Reveal from "./Reveal";
import { DEFAULT_PAIN_POINT_CONTENT, type PainPointContent } from "@/lib/sectionDefaults";

export default function PainPoint({
  content = DEFAULT_PAIN_POINT_CONTENT,
}: {
  content?: PainPointContent;
}) {
  return (
    <section className="px-6 py-20 sm:py-28 lg:px-12">
      <div className="mx-auto max-w-3xl text-center">
        <ul className="flex flex-col gap-4 font-body text-2xl text-text-primary sm:text-3xl">
          {content.frustrations.map((line, i) => (
            <li key={line}>
              <Reveal delay={i * 0.12}>{line}</Reveal>
            </li>
          ))}
        </ul>

        {/* Empathy sound bite — its own explicit line, the bridge into the
            solution (Messaging, prompt.md), not just an implied tone.
            Reveals after the frustration bullets finish staggering in. */}
        <Reveal delay={content.frustrations.length * 0.12 + 0.1} className="mt-10">
          <p className="font-body text-lg italic text-text-secondary sm:text-xl">
            {content.empathyText}
          </p>

          {/* Authority half of Guide status, not just empathy (Messaging,
              prompt.md). */}
          <p className="mt-4 font-body text-lg text-text-secondary sm:text-xl">
            {content.authorityText}
          </p>
        </Reveal>
      </div>
    </section>
  );
}
