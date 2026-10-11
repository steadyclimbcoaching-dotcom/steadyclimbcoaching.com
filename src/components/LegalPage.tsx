import { LEGAL, isPlaceholder } from "@/lib/legal";

// Shared shell for the Privacy Policy and Terms of Service.
export default function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-2xl px-6 py-24 font-body leading-relaxed text-text-secondary">
      <h1 className="font-display text-3xl font-extrabold text-text-primary">{title}</h1>
      <p className="mt-2 text-sm text-text-muted">
        {LEGAL.businessName} · Effective <Fact value={LEGAL.effectiveDate} />
      </p>
      <p className="mt-6 rounded border border-accent/40 px-4 py-3 text-sm text-text-primary">
        Draft pending legal review. Highlighted details are still to be confirmed.
      </p>
      <div className="mt-10 flex flex-col gap-10">{children}</div>
    </main>
  );
}

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="font-display text-xl font-bold text-text-primary">{title}</h2>
      <div className="mt-3 flex flex-col gap-3">{children}</div>
    </section>
  );
}

export function List({ children }: { children: React.ReactNode }) {
  return <ul className="flex list-disc flex-col gap-2 pl-5">{children}</ul>;
}

/** A value from lib/legal.ts — highlighted while it's still a [placeholder]. */
export function Fact({ value }: { value: string }) {
  return isPlaceholder(value) ? <mark className="bg-accent/25 px-1 text-text-primary">{value}</mark> : <>{value}</>;
}
