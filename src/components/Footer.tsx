import Link from "next/link";
import { SiInstagram, SiFacebook, SiTiktok, SiX, SiYoutube } from "react-icons/si";
import CookieSettingsButton from "@/components/CookieSettingsButton";
import { BRAND } from "@/lib/brand";
import { LEGAL } from "@/lib/legal";

// Real handles/URLs pending from Richard — hrefs are "#" placeholders, not
// invented URLs (a wrong guess either 404s or lands on a stranger's real
// account, worse than no link). Icons render in each platform's own brand
// color per the user's explicit request, not the site's Neon
// Orange/Electric Blue accent system — a deliberate, scoped exception to
// the locked palette (Visual Design Direction, prompt.md), same reasoning
// as leaving native app icons alone elsewhere. TikTok's official brand
// color is black, but true black is invisible against this site's
// near-black base — used white for TikTok specifically, everything else
// stays at its real brand hex.
const SOCIAL_LINKS = [
  { name: "Instagram", href: "https://www.instagram.com/steadyclimbcoaching/", Icon: SiInstagram, color: "#E4405F" },
  { name: "Facebook", href: "https://www.facebook.com/profile.php?id=61597436965643", Icon: SiFacebook, color: "#1877F2" },
  { name: "TikTok", href: "#", Icon: SiTiktok, color: "#FFFFFF" },
  // X's brand color is black too, so white for the same reason as TikTok.
  { name: "X", href: "https://x.com/stdyclimbcoach", Icon: SiX, color: "#FFFFFF" },
  { name: "YouTube", href: "#", Icon: SiYoutube, color: "#FF0000" },
];

// An icon that goes nowhere reads as broken — only render the ones with a
// real URL, so each appears on its own once its href is filled in.
const LIVE_SOCIAL_LINKS = SOCIAL_LINKS.filter(({ href }) => href !== "#");

// Two centred rows: contact, social and legal links on top; copyright and
// credit below. Spacing instead of "·" separators, so nothing dangles at a
// line end when a group wraps. Social icons get 44px tap targets.
export default function Footer() {
  return (
    <footer className="mt-auto border-t border-text-muted/20 px-6 py-10 lg:px-12">
      <div className="mx-auto flex max-w-7xl flex-col items-center gap-6 text-center font-body text-sm text-text-muted">
        <div className="flex flex-col items-center gap-4 md:flex-row md:flex-wrap md:justify-center md:gap-x-10">
          <p className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
            <a href={BRAND.phoneHref} className="hover:text-text-secondary">
              {BRAND.phone}
            </a>
            <a href={`mailto:${LEGAL.contactEmail}`} className="hover:text-text-secondary">
              {LEGAL.contactEmail}
            </a>
          </p>

          {LIVE_SOCIAL_LINKS.length > 0 && (
            <nav aria-label="Social media" className="-my-3 flex items-center gap-1">
              {LIVE_SOCIAL_LINKS.map(({ name, href, Icon, color }) => (
                <a
                  key={name}
                  href={href}
                  aria-label={name}
                  className="inline-flex size-11 items-center justify-center opacity-70 transition-opacity hover:opacity-100"
                >
                  <Icon size={20} color={color} />
                </a>
              ))}
            </nav>
          )}

          <nav aria-label="Legal" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
            <a href="/privacy-policy" className="hover:text-text-secondary">
              Privacy Policy
            </a>
            <a href="/terms-of-service" className="hover:text-text-secondary">
              Terms of Service
            </a>
            <CookieSettingsButton />
          </nav>
        </div>

        <div className="flex flex-col items-center gap-1 text-xs sm:flex-row sm:gap-x-6">
          <p>
            © {new Date().getFullYear()}{" "}
            <Link href="/" className="hover:text-text-secondary">
              {BRAND.name}
            </Link>
            . All rights reserved.
          </p>
          <p>
            Designed by{" "}
            <a href="https://laythsolutions.com/services/web-design" className="hover:text-text-secondary">
              Layth Labs
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
