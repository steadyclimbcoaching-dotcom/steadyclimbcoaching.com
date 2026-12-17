import PageTracker from "@/components/PageTracker";
import SiteHeader, { type NavLink } from "@/components/SiteHeader";
import { getAllBlocks, type PageBlockRow } from "@/lib/pageBlocks";
import { IS_DEMO } from "@/lib/brand";
import { resetDemoIfStale } from "@/lib/demoSeed";
import { BLOCK_REGISTRY } from "@/lib/blockRegistry";
import { getPricingConfig } from "@/lib/pricing";
import type { PricingConfig } from "@/lib/pricingConfigShared";
import { CERTIFICATIONS } from "@/lib/credentials";
import { BRAND } from "@/lib/brand";

// Admin content edits (page_blocks) must show up immediately on the next
// request, not from a cached build — same reasoning as the admin
// dashboard pages already using force-dynamic.
export const dynamic = "force-dynamic";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

// Practice (Organization) + founder (Person) + Service JSON-LD (Cross-Cutting Requirements, prompt.md).
// Credential names come from the fixed,
// confirmed list in lib/credentials.ts (Content Dependencies: never
// fabricate a credential) rather than from free-text copy an admin could
// change.
function structuredData(pricing: { label: string }) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: BRAND.name,
        alternateName: BRAND.shortName,
        slogan: BRAND.tagline,
        url: SITE_URL,
        founder: { "@id": `${SITE_URL}/#founder` },
      },
      {
        "@type": "Person",
        "@id": `${SITE_URL}/#founder`,
        name: BRAND.founder,
        jobTitle: BRAND.founderTitle,
        worksFor: { "@id": `${SITE_URL}/#organization` },
        url: SITE_URL,
        hasCredential: CERTIFICATIONS.map((c) => ({
          "@type": "EducationalOccupationalCredential",
          credentialCategory: "certification",
          name: c.name,
          ...(c.issuer ? { recognizedBy: { "@type": "Organization", name: c.issuer } } : {}),
        })),
      },
      {
        "@type": "Service",
        serviceType: "Personal Training",
        name: pricing.label,
        url: SITE_URL,
        areaServed: { "@type": "Place", name: "Online" },
        provider: { "@id": `${SITE_URL}/#organization` },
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
function renderBlock(block: PageBlockRow, pricing: PricingConfig, anchorId?: string): React.ReactNode {
  const def = BLOCK_REGISTRY[block.blockType];
  if (!def) {
    console.error(`[page] unknown block type "${block.blockType}" for block id ${block.id} — skipped`);
    return null;
  }
  const Component = def.component;
  const extraProps = block.blockType === "booking" || block.blockType === "pricing" ? { pricing } : {};
  const rendered = (
    <Component key={block.id} content={block.content} variant={block.variant ?? undefined} {...extraProps} />
  );
  return anchorId ? (
    <div key={block.id} id={anchorId}>
      {rendered}
    </div>
  ) : (
    rendered
  );
}

// Header menu entries, keyed by block type. Anchors go on the FIRST visible
// instance of each type only (ids must be unique), and a link is shown only
// when its section is actually on the page — blocks can be hidden in admin.
const NAV_SECTIONS: Record<string, NavLink> = {
  gallery: { id: "results", label: "Results" },
  testimonials: { id: "reviews", label: "Reviews" },
  bio: { id: "about", label: "About" },
};

// Results and Reviews are emptied until Richard has real ones. Reviews
// renders nothing when empty, so it's dropped here too — otherwise it would
// still claim the "Reviews" menu link. Results keeps its progress-marker
// list, but without client stories it isn't "Results" any more, so it loses
// the menu link (see navFor below).
function isEmptyBlock(b: PageBlockRow): boolean {
  if (b.blockType !== "testimonials") return false;
  const items = (b.content as { items?: unknown[] } | null)?.items;
  return !items || items.length === 0;
}

function navFor(b: PageBlockRow): NavLink | undefined {
  if (b.blockType === "gallery") {
    const entries = (b.content as { entries?: unknown[] } | null)?.entries;
    if (!entries || entries.length === 0) return undefined;
  }
  return NAV_SECTIONS[b.blockType];
}

export default async function Home() {
  // The demo's sample data refreshes itself once a day, so its dates stay current.
  if (IS_DEMO) await resetDemoIfStale();
  const [blocks, pricing] = await Promise.all([getAllBlocks(), getPricingConfig()]);

  const visible = blocks.filter((b) => b.visible && !isEmptyBlock(b));
  const anchorFor = new Map<number, string>();
  const navLinks: NavLink[] = [];
  for (const b of visible) {
    const nav = navFor(b);
    if (nav && !navLinks.includes(nav)) {
      anchorFor.set(b.id, nav.id);
      navLinks.push(nav);
    }
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData(pricing)) }}
      />
      <PageTracker />
      <SiteHeader links={navLinks} />
      <main id="top" className="flex-1">
        {visible.map((block) => renderBlock(block, pricing, anchorFor.get(block.id)))}
      </main>
    </>
  );
}
