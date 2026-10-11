import type { Metadata } from "next";
import LegalPage, { Fact, List, Section } from "@/components/LegalPage";
import { BRAND } from "@/lib/brand";
import { LEGAL } from "@/lib/legal";

// DRAFT — written from what the code actually collects (forms, schema,
// cookies, vendors), but it still needs review by Richard's counsel before
// launch: health data from the questionnaire raises the stakes (Cross-Cutting
// Requirements, prompt.md). Keep it in sync when data collection changes —
// a new vendor, cookie or form field belongs here too.
export const metadata: Metadata = {
  title: `Privacy Policy — ${BRAND.name}`,
  description: `How ${BRAND.name} collects, uses and protects your information.`,
};

export default function PrivacyPolicyPage() {
  return (
    <LegalPage title="Privacy Policy">
      <Section title="Who we are">
        <p>
          {LEGAL.businessName} is a personal training practice run by <Fact value={LEGAL.operator} /> (&ldquo;we&rdquo;,
          &ldquo;us&rdquo;). This policy explains what we collect when you use this website or train with us, why, and the
          choices you have. Questions go to <Fact value={LEGAL.contactEmail} />.
        </p>
      </Section>

      <Section title="What we collect">
        <List>
          <li>
            <strong>Booking details:</strong> your name, email address, the time you choose, and whether you prefer Zoom or
            Google Meet for calls.
          </li>
          <li>
            <strong>Questionnaire answers:</strong> your goals, current activity level, availability, and any injuries or
            physical limitations you tell us about. Some of this is health information, and we treat it with extra care
            (see below).
          </li>
          <li>
            <strong>Payment records:</strong> payments are handled by Stripe. We never see or store your full card number.
            We keep your email, the amount paid, and Stripe&rsquo;s reference numbers.
          </li>
          <li>
            <strong>Coaching notes:</strong> notes your coach writes about your sessions and progress.
          </li>
          <li>
            <strong>Website usage:</strong> pages visited, steps such as starting a booking, the site that referred you, and
            campaign tags in the link you clicked (for example &ldquo;utm_source=instagram&rdquo;). This is tied to a random
            ID that lasts only until you close the browser tab, not to your name.
          </li>
          <li>
            <strong>Spam protection:</strong> our forms use Cloudflare Turnstile, which looks at technical signals from your
            browser to tell people from bots.
          </li>
        </List>
      </Section>

      <Section title="How we use it">
        <List>
          <li>To schedule and run your calls and sessions, and send confirmations and follow-ups.</li>
          <li>To design training around your goals, history and limitations.</li>
          <li>To take payments and keep the records the law requires.</li>
          <li>To understand which pages and channels bring people to the site, and improve it.</li>
          <li>To measure our advertising, but only if you accept advertising cookies.</li>
        </List>
      </Section>

      <Section title="Your health information">
        <p>
          Questionnaire answers about injuries, limitations and activity are used only to coach you safely. They are seen
          only by your coach and the people who run the site for us. They are never shared with advertising platforms, never
          sold, and never used for marketing. We keep them {LEGAL.healthDataRetention}, then delete them. You agreed to this
          when you ticked the consent box on the questionnaire.
        </p>
      </Section>

      <Section title="Who we share it with">
        <p>We don&rsquo;t sell your personal information. We share it only with services that help us run the business:</p>
        <List>
          <li>Vercel (website hosting and photo storage) and Neon (database).</li>
          <li>Stripe (payments).</li>
          <li>Resend and SendGrid (sending email).</li>
          <li>Zoom or Google Meet (video calls, whichever you choose).</li>
          <li>Cloudflare (spam protection on forms).</li>
          <li>
            Meta, Google, Microsoft, X and TikTok (advertising measurement), only if you accept advertising cookies. They
            receive browsing and conversion events, such as a completed booking, never your questionnaire answers.
          </li>
        </List>
        <p>We may also disclose information when the law requires it, or to protect someone&rsquo;s safety.</p>
      </Section>

      <Section title="Cookies and similar technology">
        <List>
          <li>
            <strong>Advertising cookies</strong> are off until you choose &ldquo;Accept&rdquo; on the banner. You can change
            your mind any time with &ldquo;Cookie settings&rdquo; at the bottom of every page. We remember your choice for
            about 6 months, then ask again.
          </li>
          <li>
            <strong>A visit ID</strong> stored in your browser tab counts visits and booking steps. It is deleted when you
            close the tab.
          </li>
          <li>
            <strong>A sign-in cookie</strong> is used only by our staff on the admin pages and lasts 12 hours.
          </li>
        </List>
      </Section>

      <Section title="How long we keep it">
        <List>
          <li>Questionnaire and health information: {LEGAL.healthDataRetention}.</li>
          <li>Booking and payment records: as long as tax and accounting law requires.</li>
          <li>Website usage data: as long as it&rsquo;s useful for improving the site, without your name attached.</li>
        </List>
      </Section>

      <Section title="Your choices and rights">
        <p>
          You can ask us to show you, correct or delete the information we hold about you, or to stop using it. Email{" "}
          <Fact value={LEGAL.contactEmail} /> and we&rsquo;ll act on your request within {LEGAL.deletionDays} days. We may
          need to keep some payment records where the law requires it. Depending on where you live, you may have further
          rights under local law, and we&rsquo;ll honor them.
        </p>
      </Section>

      <Section title="Security">
        <p>
          The site uses encrypted connections (HTTPS), admin pages are password-protected, and our service providers keep
          data on secured infrastructure. No system is perfectly secure; if a breach affects you, we&rsquo;ll tell you as the
          law requires.
        </p>
      </Section>

      <Section title="Age">
        <p>
          Our services are for adults aged {LEGAL.minimumAge} and over. We don&rsquo;t knowingly collect information from
          anyone younger. If you think a child has given us information, contact us and we&rsquo;ll delete it.
        </p>
      </Section>

      <Section title="Changes to this policy">
        <p>
          If we change this policy, we&rsquo;ll update the date at the top. If a change materially affects how we use
          information you&rsquo;ve already given us, we&rsquo;ll tell you by email first.
        </p>
      </Section>

      <Section title="Contact">
        <p>
          {LEGAL.businessName}
          {LEGAL.mailingAddress && <>, {LEGAL.mailingAddress}</>}. Email: <Fact value={LEGAL.contactEmail} />.
        </p>
      </Section>
    </LegalPage>
  );
}
