import type { Metadata } from "next";
import LegalPage, { Fact, List, Section } from "@/components/LegalPage";
import { BRAND } from "@/lib/brand";
import { LEGAL } from "@/lib/legal";

// DRAFT — needs review by Richard's counsel before launch, alongside the
// liability waiver / PAR-Q (Cross-Cutting Requirements, prompt.md). The
// cancellation window, governing state and legal entity live in lib/legal.ts
// and show highlighted until confirmed.
export const metadata: Metadata = {
  title: `Terms of Service — ${BRAND.name}`,
  description: `The terms for using the ${BRAND.name} website and training services.`,
};

export default function TermsOfServicePage() {
  return (
    <LegalPage title="Terms of Service">
      <Section title="Agreement">
        <p>
          These terms apply when you use this website, book a call or session, or train with {LEGAL.businessName}, a
          personal training practice run by <Fact value={LEGAL.operator} /> (&ldquo;we&rdquo;, &ldquo;us&rdquo;). By
          booking or paying, you agree to them. You must be {LEGAL.minimumAge} or older to use our services.
        </p>
      </Section>

      <Section title="Not medical advice">
        <p>
          We are fitness and nutrition coaches, not doctors, physical therapists or dietitians. Nothing on this site or in
          our coaching is medical advice, diagnosis or treatment. Talk to your doctor before starting a new exercise or
          nutrition program, especially if you have a medical condition, injury, are pregnant, or take medication.
        </p>
      </Section>

      <Section id="health-screening" title="Health screening and safety">
        <List>
          <li>
            Before your first paid session you must complete our questionnaire, including its health questions, and
            accept these terms. Answer honestly and completely.
          </li>
          <li>Tell us straight away about any change in your health, injuries or medication.</li>
          <li>
            Stop exercising and tell your coach if you feel pain, dizziness, shortness of breath or anything unusual.
          </li>
          <li>
            For online sessions, you&rsquo;re responsible for a safe space to train and for the condition of your own
            equipment.
          </li>
        </List>
      </Section>

      <Section title="Bookings and payment">
        <List>
          <li>The free strategy call is free and comes with no obligation to buy anything.</li>
          <li>
            Paid sessions are charged at the price shown when you book, through Stripe. Prices may change, but never for a
            session you&rsquo;ve already paid for.
          </li>
          <li>A booking is confirmed once payment goes through and you receive a confirmation email.</li>
        </List>
      </Section>

      <Section title="Cancellations, rescheduling and refunds">
        <List>
          <li>
            You can reschedule or cancel a paid session free of charge with at least{" "}
            <Fact value={LEGAL.cancellationNotice} /> notice, by replying to your confirmation email.
          </li>
          <li>
            Cancellations with less notice, and missed sessions, are charged in full, unless there&rsquo;s an emergency or
            illness. Then we&rsquo;ll work something out with you.
          </li>
          <li>If we have to cancel, we&rsquo;ll offer you a new time or a full refund, whichever you prefer.</li>
          <li>Refunds go back to the card you paid with, normally within 5 to 10 business days.</li>
        </List>
      </Section>

      <Section title="Results">
        <p>
          Results depend on many things, including your consistency, sleep, nutrition, health and genetics. We can&rsquo;t
          guarantee any particular result. Testimonials on this site describe individual experiences, not typical or
          promised outcomes.
        </p>
      </Section>

      <Section id="assumption-of-risk" title="Assumption of risk">
        <p>
          Exercise carries a risk of injury. By training with us you accept that risk, and you confirm it on the
          questionnaire before your first session. Nothing in these terms limits liability that can&rsquo;t be limited by law, including
          for gross negligence or willful misconduct.
        </p>
      </Section>

      <Section title="Limitation of liability">
        <p>
          To the fullest extent the law allows, we aren&rsquo;t liable for indirect or consequential losses. Our total
          liability for any claim about our services is limited to the amount you paid us in the 12 months before the
          claim.
        </p>
      </Section>

      <Section title="Our content">
        <p>
          The website, training programs, workouts and materials we give you belong to us. You may use them for your own
          personal training, but not copy, share, sell or publish them without our written permission.
        </p>
      </Section>

      <Section title="Using this website">
        <p>
          Please don&rsquo;t misuse the site: no automated scraping, spam bookings, attempts to break its security, or false
          information in forms. We may refuse or cancel bookings that break these terms, with a refund for anything
          you&rsquo;ve paid for and not received.
        </p>
      </Section>

      <Section title="Other services">
        <p>
          Payments, video calls and email run through third-party services (Stripe, Zoom, Google Meet and others), and
          their own terms also apply. Our <a href="/privacy-policy" className="text-text-primary underline underline-offset-4">Privacy Policy</a>{" "}
          explains how we handle your information.
        </p>
      </Section>

      <Section title="Governing law">
        <p>
          These terms are governed by the laws of <Fact value={LEGAL.governingState} />, United States. Any dispute will be
          handled by the courts of that state, unless the law where you live gives you the right to bring it there.
        </p>
      </Section>

      <Section title="Changes and contact">
        <p>
          We may update these terms and will change the date at the top when we do. Changes don&rsquo;t affect sessions
          you&rsquo;ve already paid for. Questions: <Fact value={LEGAL.contactEmail} />
          {LEGAL.mailingAddress && <>, or write to {LEGAL.mailingAddress}</>}.
        </p>
      </Section>
    </LegalPage>
  );
}
