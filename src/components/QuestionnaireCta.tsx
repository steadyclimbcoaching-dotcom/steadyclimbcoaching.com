// Shown on the booking confirmation pages, so a client can do their
// pre-session questionnaire (and waiver) immediately — not only via the
// confirmation email, which may be delayed, filtered, or not sent at all.
export default function QuestionnaireCta({ href, done = false }: { href: string; done?: boolean }) {
  if (done) {
    return (
      <p className="mt-8 border border-text-muted/20 p-5 font-body text-sm text-text-secondary">
        Your pre-session questionnaire is already in — thank you.
      </p>
    );
  }
  return (
    <div className="mt-10 border border-text-muted/20 p-6 text-left">
      <p className="font-display text-base font-bold text-text-primary">One last step before we meet</p>
      <p className="mt-2 font-body text-sm text-text-secondary">
        A few quick questions about your goals, activity level and any injuries — about two minutes, and it means
        our time together is built around you from the start.
      </p>
      <a
        href={href}
        className="mt-5 inline-flex items-center justify-center rounded-sm bg-accent px-6 py-3 font-display text-sm font-bold text-accent-text"
      >
        Fill out your questionnaire
      </a>
    </div>
  );
}
