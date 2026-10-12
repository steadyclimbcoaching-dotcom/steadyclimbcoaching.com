import { BRAND } from "@/lib/brand";
import type { Metadata } from "next";
import { Unbounded, Fraunces } from "next/font/google";
import "./globals.css";
import MarketingConsent from "@/components/MarketingConsent";
import Footer from "@/components/Footer";
import PublicOnly from "@/components/PublicOnly";

// Locked typography (Visual Design Direction, prompt.md): Unbounded for
// Hero-archetype moments, Fraunces for Caregiver-toned body/prose. Only
// these two families — no third "safe" UI font.
const unbounded = Unbounded({
  variable: "--font-unbounded",
  subsets: ["latin"],
  weight: ["500", "700", "800"],
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  style: ["normal", "italic"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: `${BRAND.name} — personal training with ${BRAND.founder}`,
  description: `Personal training built around your body, not a generic program. Get a free strategy call with ${BRAND.founder}, ${BRAND.founderTitle.toLowerCase()} at ${BRAND.name}.`,
  openGraph: {
    title: `${BRAND.name} — ${BRAND.tagline}`,
    siteName: BRAND.name,
    description:
      "Personal training built around your body, not a generic program.",
    type: "website",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${unbounded.variable} ${fraunces.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-canvas text-text-primary">
        {children}
        {/* Site-wide footer (designer credit, legal links) on every public page. */}
        <PublicOnly>
          <Footer />
        </PublicOnly>
        <MarketingConsent />
      </body>
    </html>
  );
}
