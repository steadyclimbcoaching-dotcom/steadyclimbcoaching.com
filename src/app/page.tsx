import Hero from "@/components/Hero";
import PageTracker from "@/components/PageTracker";
import PainPoint from "@/components/PainPoint";
import BeforeAfterGallery from "@/components/BeforeAfterGallery";
import Testimonials from "@/components/Testimonials";
import ROICalculator from "@/components/ROICalculator";
import Bio from "@/components/Bio";
import Booking from "@/components/Booking";
import Pricing from "@/components/Pricing";
import Footer from "@/components/Footer";
import { getAllSectionsMap, SECTION_DEFS } from "@/lib/sectionContent";
import { getPricingConfig } from "@/lib/pricing";
import {
  DEFAULT_HERO_CONTENT,
  type HeroContent,
  DEFAULT_PAIN_POINT_CONTENT,
  type PainPointContent,
  DEFAULT_GALLERY_CONTENT,
  type GalleryContent,
  DEFAULT_TESTIMONIALS_CONTENT,
  type TestimonialsContent,
  DEFAULT_ROI_CALCULATOR_CONTENT,
  type ROICalculatorContent,
  DEFAULT_BIO_CONTENT,
  type BioContent,
  DEFAULT_BOOKING_CONTENT,
  type BookingContent,
  DEFAULT_PRICING_CONTENT,
  type PricingContent,
} from "@/lib/sectionDefaults";

// Admin content edits (site_sections) must show up immediately on the next
// request, not from a cached build — same reasoning as the admin dashboard
// pages already using force-dynamic.
export const dynamic = "force-dynamic";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

// Person + Service JSON-LD (Cross-Cutting Requirements, prompt.md). Sourced
// from the same admin-editable bio/pricing content the page itself renders
// — never a separately-hardcoded copy — so structured data can't drift out
// of sync with what's actually on the page. The credential *name* is fixed
// to Richard's one confirmed real certification (Content Dependencies:
// never fabricate a credential) rather than pulled from free-text copy.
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

function section<T>(
  sectionsMap: Map<string, { content: unknown; visible: boolean; sortOrder: number }>,
  key: string,
  fallback: T,
): { content: T; visible: boolean; sortOrder: number | null } {
  const row = sectionsMap.get(key);
  if (!row) return { content: fallback, visible: true, sortOrder: null };
  return { content: row.content as T, visible: row.visible, sortOrder: row.sortOrder };
}

export default async function Home() {
  const [sectionsMap, pricing] = await Promise.all([getAllSectionsMap(), getPricingConfig()]);

  const hero = section<HeroContent>(sectionsMap, "hero", DEFAULT_HERO_CONTENT);
  const painPoint = section<PainPointContent>(sectionsMap, "pain_point", DEFAULT_PAIN_POINT_CONTENT);
  const gallery = section<GalleryContent>(sectionsMap, "gallery", DEFAULT_GALLERY_CONTENT);
  const testimonials = section<TestimonialsContent>(
    sectionsMap,
    "testimonials",
    DEFAULT_TESTIMONIALS_CONTENT,
  );
  const roi = section<ROICalculatorContent>(
    sectionsMap,
    "roi_calculator",
    DEFAULT_ROI_CALCULATOR_CONTENT,
  );
  const bio = section<BioContent>(sectionsMap, "bio", DEFAULT_BIO_CONTENT);
  const booking = section<BookingContent>(sectionsMap, "booking", DEFAULT_BOOKING_CONTENT);
  const pricingSection = section<PricingContent>(sectionsMap, "pricing", DEFAULT_PRICING_CONTENT);

  // key -> rendered element (or false if hidden) — built once, ordered below.
  const rendered: Record<string, React.ReactNode> = {
    hero: hero.visible && <Hero key="hero" content={hero.content} />,
    pain_point: painPoint.visible && <PainPoint key="pain_point" content={painPoint.content} />,
    gallery: gallery.visible && <BeforeAfterGallery key="gallery" content={gallery.content} />,
    testimonials: testimonials.visible && (
      <Testimonials key="testimonials" content={testimonials.content} />
    ),
    roi_calculator: roi.visible && <ROICalculator key="roi_calculator" content={roi.content} />,
    bio: bio.visible && <Bio key="bio" content={bio.content} />,
    booking: booking.visible && (
      <Booking key="booking" content={booking.content} pricing={pricing} />
    ),
    pricing: pricingSection.visible && (
      <Pricing key="pricing" content={pricingSection.content} pricing={pricing} />
    ),
  };

  // Order: a section's own sortOrder if it has a DB row, otherwise its
  // position in SECTION_DEFS — so a fresh DB with zero rows renders in
  // exactly the order it always has.
  const defOrder = new Map(SECTION_DEFS.map((d, i) => [d.key, i]));
  const orderedKeys = SECTION_DEFS.map((d) => d.key).sort((a, b) => {
    const oa = sectionsMap.get(a)?.sortOrder ?? defOrder.get(a) ?? 0;
    const ob = sectionsMap.get(b)?.sortOrder ?? defOrder.get(b) ?? 0;
    return oa - ob;
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData(bio.content, pricing)) }}
      />
      <PageTracker />
      <main className="flex-1">{orderedKeys.map((key) => rendered[key])}</main>
      <Footer />
    </>
  );
}
