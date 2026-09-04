import PageTracker from "@/components/PageTracker";
import Footer from "@/components/Footer";
import { getAllBlocks, type PageBlockRow } from "@/lib/pageBlocks";
import { BLOCK_REGISTRY } from "@/lib/blockRegistry";
import { getPricingConfig } from "@/lib/pricing";
import type { PricingConfig } from "@/lib/pricingConfigShared";
import { DEFAULT_BIO_CONTENT, type BioContent } from "@/lib/sectionDefaults";

// Admin content edits (page_blocks) must show up immediately on the next
// request, not from a cached build — same reasoning as the admin
// dashboard pages already using force-dynamic.
export const dynamic = "force-dynamic";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

// Person + Service JSON-LD (Cross-Cutting Requirements, prompt.md). Sourced
// from the same admin-editable bio content the page itself renders — never
// a separately-hardcoded copy — so structured data can't drift out of sync
// with what's actually on the page. The credential *name* is fixed to
// Richard's one confirmed real certification (Content Dependencies: never
// fabricate a credential) rather than pulled from free-text copy.
function structuredData(bio: BioContent, pricing: { label: string }) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        name: "Richard Parkes",
        jobTitle: "Personal Trainer",
        url: SITE_URL,
        hasCredential: {
          "@type": "EducationalOccupationalCredential",
          credentialCategory: "certification",
          name: "ISSA Certified Personal Trainer",
          description: bio.certificationsText,
        },
      },
      {
        "@type": "Service",
        serviceType: "Personal Training",
        name: pricing.label,
        url: SITE_URL,
        areaServed: "Remote and in-person",
        provider: { "@type": "Person", name: "Richard Parkes" },
      },
    ],
  };
}

// Booking and Pricing are the only block types that need data beyond their
// own content (the shared pricing config) — special-cased here rather than
// widening every block type's registry signature for two exceptions. An
// unknown blockType (e.g. a row left over from a removed registry entry)
// is skipped, not a crash — one bad row must never take the whole
// homepage down (Reliability Patterns).
function renderBlock(block: PageBlockRow, pricing: PricingConfig): React.ReactNode {
  const def = BLOCK_REGISTRY[block.blockType];
  if (!def) {
    console.error(`[page] unknown block type "${block.blockType}" for block id ${block.id} — skipped`);
    return null;
  }
  const Component = def.component;
  const extraProps = block.blockType === "booking" || block.blockType === "pricing" ? { pricing } : {};
  return (
    <Component key={block.id} content={block.content} variant={block.variant ?? undefined} {...extraProps} />
  );
}

export default async function Home() {
  const [blocks, pricing] = await Promise.all([getAllBlocks(), getPricingConfig()]);

  const bioBlock = blocks.find((b) => b.blockType === "bio");
  const bioContent = (bioBlock?.content as BioContent | undefined) ?? DEFAULT_BIO_CONTENT;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData(bioContent, pricing)) }}
      />
      <PageTracker />
      <main className="flex-1">
        {blocks.filter((b) => b.visible).map((block) => renderBlock(block, pricing))}
      </main>
      <Footer />
    </>
  );
}
