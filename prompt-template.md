# [Business/Brand Name] Website — Build Prompt (Template)

> **How to use this template — read this as a direct instruction to you, the AI coding tool, not as
> background material.** This document is industry-agnostic by design: every question, framework, and
> table below (scaffolding questions, PEACE, brand archetypes, color theory) is written to be re-derived
> for *any* business — a dental practice, a SaaS product, a funeral home, a B2B logistics platform, a
> children's toy brand — not just the ones that happen to appear as examples. An example industry
> appearing in a table is a worked illustration of the method, never a shortcut that excuses skipping
> the reasoning for a different industry. Fill in every `[bracketed]` field for the specific business.
> Do not reuse a previous project's archetype, palette, fonts, "unforgettable" signature moment, or
> PEACE sound bites — Steps under Visual Design Direction and the Messaging framework must be re-run
> fresh every time, for every industry, so the output doesn't converge toward a generic house style.
> Delete this note once filled in.

> **Before filling in a single bracket, you MUST ask the stakeholder these questions, one at a time,
> and wait for real answers — do not answer them yourself, do not infer them from the business name or
> category, and do not proceed on a plausible guess.** A guessed answer produces a generic result even
> when the template's method is followed correctly, and this holds for every industry, not just the
> ones where the "right" answer feels obvious. Ask:
> 1. What exactly does this business sell or do, and who specifically is the ideal customer (not
>    "everyone")?
> 2. Founder-led personal brand, or company/product brand?
> 3. What do 2-3 direct competitors' sites look like? (needed to avoid landing on the same generic
>    direction everyone else in the space already uses)
> 4. Is there an existing brand — logo, colors, fonts — to work within, or is this being created from
>    scratch?
> 5. What's the single action a visitor should take? (the Phase 1 core conversion action)
> 6. Does this business need online payments/transactions, and does it need a logged-in user area?
>    (determines whether Phase 2 / Phase 3 apply at all)
> 7. Any hard constraints — existing hosting/CMS, budget, timeline, must-use tech?
> 8. What's the one thing a visitor should remember and describe to someone else afterward?
> 9. Is the core service delivered in-person, remote, or hybrid? (determines whether video-call
>    tooling, location/maps, or scheduling logistics belong in the locked stack at all)
> 10. Beyond a generic Privacy Policy/Terms of Service, does this industry require its own consent or
>     disclosure documents (liability waiver, medical consent, financial/investment disclosure, age
>     verification)? If unsure, treat "yes" as the safe default and confirm with the stakeholder before
>     launch, not after.
> 11. How long should user-submitted data actually be retained, and who can request its deletion? Get
>     a real answer — don't leave "stated retention period" as an unfilled placeholder in the shipped
>     copy.
> 12. Who actually approves content and design changes — one founder, or multiple stakeholders (a
>     marketing team, a board, a franchise structure)? This decides who the "stakeholder" in questions
>     1-11 even is, and whether the Admin Dashboard section's content-editing permissions need more than
>     one tier (see that section's two-role split).
> 13. Once launched, how often will content actually change, and who maintains it — the same person
>     building the site, or someone non-technical after handoff? A site that will sit untouched for
>     years needs no admin content layer at all; one that changes weekly needs one; one where a
>     non-technical owner adds/reorders/removes whole sections on their own needs the block-registry
>     escalation (Admin Dashboard section, below) — get this answer before scoping that work either way.
> 14. Is this a brand-new domain, or does the business already have an existing site/traffic/search
>     ranking to preserve? (determines whether URL structure, redirects, and SEO continuity are locked
>     requirements from day one, not a Phase-later concern) If the business has multiple locations,
>     confirm which one this build is actually for and check the existing site yourself rather than
>     assuming — a real build found the location in question listed as "Coming Soon" on the business's
>     own live site while a different location was the one actually operating, discovered only by
>     fetching the real site instead of trusting the scaffolding answer at face value.
> 15. What market/geography does this serve — one city, one country, or multiple? (determines currency,
>     language/localization, and which jurisdiction's legal requirements govern Privacy Policy, Terms of
>     Service, and any consent documents from question 10)
>
> Do not proceed past Step 1 of Visual Design Direction (Domain/Audience/Tone), the Messaging framework,
> or brand archetype selection on assumption — those fields must come from real answers run through the
> actual method below, not a plausible guess or a pattern-matched answer from a similar-sounding
> industry.

**Role:** Act as a senior full-stack developer and UI/UX expert specializing in high-conversion
`[industry]` platforms.

**Project:** Build a `[business type, e.g. "boutique law firm," "SaaS analytics tool," "artisan bakery
e-commerce site," "dental practice"]` website in phased milestones — Phase 1 (marketing site + core
conversion action), Phase 2 (transactions/payments, if applicable), Phase 3 (authenticated user
area, if applicable). Confirm each phase works before starting the next; do not attempt all phases in
one pass.

**Core goal:** Convert visitors into `[customers / clients / patients / subscribers / leads]` by
`[showcasing expertise / building trust / demonstrating product value — pick what's true]`, while
selling on the emotional reality of the audience, not just features.

---

## Locked Tech Decisions

Resolve every "or" before implementation starts — an AI coding tool given open choices will either
pick arbitrarily or half-implement both. Example defaults (swap per project constraints, but always
end with one locked stack, never a list of options):

- Framework: `[e.g. Next.js App Router]`
- Styling: `[e.g. Tailwind CSS]`
- Animation: `[e.g. GSAP + ScrollTrigger, or CSS-only, or Motion for React]`
- UI components: **split by role, not one blanket library.** Interaction chrome — dialogs, dropdowns,
  comboboxes, tooltips, accordions, toast notifications, form-field wiring — use an accessible
  headless/primitive library (Radix, via shadcn/ui, or Headless UI) for the parts that are hard to get
  right by hand (focus trapping, keyboard nav, ARIA) and aren't where brand differentiation lives anyway.
  Never ship its default visual skin as-is: restyle to the project's own locked design tokens (the same
  CSS-variable tokens already driving color/spacing everywhere else) before it ships — that restyle is
  cheap specifically because those tokens already exist, not a redesign. Brand-expression surfaces (hero,
  the Visual Design Direction's "one unforgettable thing," any custom decorative motif) stay fully
  bespoke — no component library, by design; that's exactly what the ranked-five-directions process in
  Visual Design Direction (below) exists to produce, and no generic library was ever going to produce it.
  Decide per component, not per project: "is this chrome, or is this the brand?" Defaulting an entire
  project to one library's out-of-the-box look makes that library's personality the site's personality,
  in place of the one Visual Design Direction actually chose.
- Icons: same split as UI components. Functional/generic icons (chevrons, close buttons, nav toggles,
  form icons — where meaning matters more than exact rendering) use a component icon library (Lucide,
  Heroicons, Phosphor, Tabler, Iconoir) via npm, not hand-pasted inline SVGs — add `aria-hidden="true"`
  to decorative icons and `aria-label` to functional icons with no visible text. Brand-specific icons (an
  exact-brand-color social media mark, a custom decorative motif unique to this business's identity) stay
  hand-built SVGs — an icon library was never going to have the exact gradient a brand's Instagram mark
  needs, or a motif invented specifically for this one site.
- Database: `[e.g. PostgreSQL via Prisma/Drizzle — only if the project needs persistence]`
- Auth: `[only if there's an authenticated area — e.g. NextAuth/Auth.js]`
- Payments: `[only if transactional — e.g. Stripe Checkout + Billing Portal, no raw card fields]`
- Email: `[e.g. Resend as primary — only if the flow sends transactional email. If any core flow's only
  user-visible confirmation is an email, lock a fallback provider too (e.g. SendGrid) with real
  fallback-on-send-failure logic, not just "a key is configured" — see Reliability Patterns below]`
- Additional communication channels — **each one is independently optional; lock in only the channels
  this specific business's actual audience uses,** not a default set. A channel nobody checks is wasted
  build scope and one more integration that can silently fail unnoticed:
  - SMS/texting (customer-facing): `[e.g. Twilio — booking reminders, appointment confirmations, 2FA,
    or a direct contact channel, if this audience responds to texts faster than email]`.
  - Live chat (customer-facing): `[e.g. a hosted widget (Intercom/Crisp/Tawk.to) for human-staffed chat,
    or a custom LLM-backed chatbot behind a serverless route if the business wants automated lead
    capture/FAQ handling instead of a staffed inbox]`.
  - WhatsApp (customer-facing): `[e.g. WhatsApp Business API via Meta — relevant when the target market
    treats WhatsApp as the dominant messaging platform (common outside the US); budget real lead time
    for Meta's business-verification process, it is not an instant signup like the others]`.
  - Slack (internal-facing only — notifies the business owner/operator, not the customer): `[e.g. an
    Incoming Webhook posting new-lead/new-booking alerts to the operator's own workspace — treat the
    webhook URL as a secret, since anyone holding it can post into that channel]`.
  If any of these becomes the *only* way a critical confirmation reaches someone (the same role email
  plays in the Email entry above), it needs the same fallback-on-failure discipline as Email — Reliability
  Pattern #2 applies to any single-channel notification path, not just email specifically.
- Hosting: `[e.g. Vercel — preview deployment per PR as staging, production on main; each phase gate is
  confirmed against a preview URL, not local dev only]`
- DNS/domain: `[e.g. Cloudflare, pointed at hosting provider]`
- Bot/spam protection: `[e.g. Cloudflare Turnstile on every form that writes to a DB or sends email]`
- `[If the core service is delivered remotely: video-call tooling, e.g. Zoom/Meet, and how the link
  reaches the user]`. Two proven integration shapes, pick per provider: **Zoom** via Server-to-Server
  OAuth (an account-level app credential, no per-user consent flow, good when the business owns one
  Zoom account for all calls) vs. **Google Meet** via one-time user OAuth consent (the business owner
  authorizes once, tokens refresh silently after — good when the meeting should live on the owner's own
  calendar). Both should degrade gracefully (no crash, a clear fallback message) if unconfigured, so the
  booking flow itself isn't blocked on video-provider setup during early development.
- `[If the core conversion action is a booking/scheduling flow]`: decide **build vs. buy** explicitly
  before Phase 1. A locked third-party scheduler (Calendly, Fresha) is the default — less code, they own
  timezone/reschedule/cancellation edge cases. Build a self-hosted calendar only when a real requirement
  the third party can't meet forces it (e.g. availability must be checked before payment in the same
  flow, or booking data must join against another table no export/webhook exposes cleanly). If
  self-built: store recurring availability separately from concrete bookings, convert to UTC at read
  time (never store the business owner's local time as if it were UTC), and enforce the double-booking
  guard at the database layer. **If every bookable item shares one fixed duration, a partial unique
  index on the scheduled-start column (active only while a booking is in a live state) is enough. The
  moment two bookable items can have different durations — a 60-minute facial and a 75-minute massage
  sharing one private suite, say — that same index stops working**, because two bookings with different
  start times can still overlap in the room; use a Postgres exclusion constraint on the actual time
  range instead (`EXCLUDE USING gist (tstzrange(scheduled_start, scheduled_end) WITH &&) WHERE (status
  IN (...))`, `btree_gist` extension required — see Reliability Pattern #26). App-level-only race
  checking is not sufficient under concurrent requests either way. Also decide up front how a
  variable/range-priced service (`"$95–$150, final price set at consultation"`) fits the booking flow —
  the fixed-price-per-item model most booking flows assume has no natural slot for "starting at" pricing;
  either resolve it to a real minimum-price bookable item (labeled as a starting price, not the final
  one) or keep it off the direct-booking path entirely and route it through a contact/consultation step
  instead. Don't leave it ambiguous — a stakeholder-supplied price *range* reaching the code as if it
  were a fixed deposit amount is exactly the kind of gap that surfaces mid-build, not at design time.
  If self-built, remember that a third-party scheduler's real value isn't just the booking UI — it's
  that the business owner can change their own hours and add a holiday closure without calling a
  developer. A self-built calendar has to earn that same ground: recurring availability needs an
  admin-editable UI, not just a one-time seed script, and needs a way to express a one-off date-specific
  closure (a holiday, vacation, a renovation day) layered on top of the recurring weekly pattern — the
  two are genuinely different problems (Reliability Pattern #35), and a build that only handles the
  recurring pattern still leaves the owner needing a developer the moment they close for a week.
- Analytics: `[e.g. Vercel Web Analytics, Plausible — pick a privacy-friendly option if a consent
  banner isn't otherwise required]`. List the actual conversion events to track — e.g. core-action
  started, core-action completed, form submitted, checkout started, checkout completed. "Converts
  visitors" is unverifiable without this.
- Ad/marketing pixels — **optional, and a distinct category from Analytics above; only include the
  platforms this business actually runs paid campaigns on:** `[e.g. Google Tag Manager as the single
  container for a Google Ads conversion tag, Meta/Facebook Pixel, X (Twitter) Pixel, TikTok Pixel, or
  any other ad platform's retargeting/conversion tag]`. These are not the same as the privacy-friendly
  Analytics entry above and **do not inherit its "no consent banner needed" reasoning** — ad-platform
  pixels are third-party tracking cookies, and depending on the target market from scaffolding question
  15, may legally require an opt-in consent mechanism before they're allowed to fire at all (GDPR-style
  jurisdictions: opt-in required; other markets may allow opt-out). Decide the actual legal requirement
  for this business's real market before wiring any pixel to fire unconditionally on page load, and gate
  it behind consent if required rather than assuming it's fine because Analytics was fine.

---

## Accounts & Credentials Checklist (get these before or during Phase 1, not discovered mid-build)

Every item below maps to a Locked Tech Decision above — include only the ones that entry actually
locked in; delete the rest. Two different kinds of item, don't conflate them: **third-party accounts**
(the stakeholder or you must sign up / already have access — an AI coding tool cannot create these on
its own) vs. **self-generated secrets** (random values the build itself produces — no external signup,
but still must be real, unique, non-placeholder values before anything reaches production, per
Reliability Pattern #14's deployment checklist).

**Hosting & source control (needed for every project):**
- [ ] Git hosting (GitHub/GitLab/etc.) — a real repo, not building unversioned.
- [ ] Hosting platform account (`[e.g. Vercel]`) — CLI authenticated, project created and linked to the
  git repo so pushes to the production branch auto-deploy (verify this actually works with a real
  trigger deploy before relying on it, per Reliability Pattern #14).
- [ ] Domain registrar/DNS provider access (`[e.g. Cloudflare, or wherever the domain was purchased]`)
  — even if the domain isn't purchased yet, know who will own it and who has DNS access, since pointing
  it at the hosting platform is a real launch-blocking step, not an afterthought (see this project's own
  Open Items: `richardparkes.com not yet purchased; production is still on the *.vercel.app subdomain`
  is exactly this gap, tracked and still open as of this writing).

**Database (only if the Locked Tech Decisions' Database entry is filled in):**
- [ ] A managed Postgres (or chosen DB) provider account (`[e.g. Neon, via the hosting platform's
  marketplace integration for automatic env-var provisioning]`).
- [ ] Local dev database (`[e.g. Docker Postgres]`) — running before any schema/migration work starts,
  and kept in sync with production via the same migration tool run against all three targets (local
  dev, local test, production — Reliability Pattern #21).

**Transactional email (only if any core flow's user-visible confirmation is an email):**
- [ ] Primary provider account + API key (`[e.g. Resend]`), with a verified sending domain — an
  unverified domain silently degrades deliverability even when the API call itself succeeds.
- [ ] Fallback provider account + API key (`[e.g. SendGrid]`) — required, not optional, per the Locked
  Tech Decisions' Email entry; a single-provider setup has no real fallback when the primary silently
  starts failing (Reliability Pattern #2).

**Payments (only if Phase 2 applies):**
- [ ] Payment processor account (`[e.g. Stripe]`) — test-mode keys for development, live-mode keys
  swapped in only right before real launch (this project's own Open Items list still has "Stripe keys
  are still test-mode only" as an unclosed blocking item — a real example of how easy this is to leave
  unresolved).
- [ ] Webhook endpoint registered against the *real deployed URL* (not `localhost`), producing a
  real signing secret — a webhook secret generated against a dev/preview URL will not validate events
  sent to the production endpoint; re-register after the domain goes live (Reliability Pattern #14).

**Bot/spam protection (any form that writes to a DB or sends email):**
- [ ] Provider account (`[e.g. Cloudflare Turnstile]`) with a real widget provisioned for the actual
  production domain — the documented "always pass" test key looks identical to a working real key in
  casual testing and has shipped to production undetected before (Reliability Pattern #15); confirm the
  live site-key value directly (`vercel env pull --environment=production` or equivalent), don't just
  confirm *a* value is set.

**Video-call tooling (only if the core service is delivered remotely and video-call integration was
locked in):**
- [ ] Zoom: a Marketplace app with Server-to-Server OAuth credentials (Account ID, Client ID, Client
  Secret) — one account-level app, no per-user consent flow.
- [ ] Google Meet: a Google Cloud project with the Calendar API enabled and an OAuth consent screen
  configured (Client ID, Client Secret) — the business owner completes a one-time consent flow after
  deploy; this can't be pre-generated, only the app credentials that enable it can be.

**Additional communication channels (only the ones actually locked in above — most projects need none
of these):**
- [ ] SMS: `[e.g. Twilio]` account, a provisioned phone number, and API credentials.
- [ ] Live chat: `[e.g. Intercom/Crisp/Tawk.to]` account + widget install key, or — if a custom LLM
  chatbot instead — the same LLM API key/serverless-route setup as any other AI integration.
- [ ] WhatsApp: WhatsApp Business API access via Meta Business Manager — start this signup early, the
  business-verification step alone can take real calendar days, unlike the near-instant signups above.
- [ ] Slack: an Incoming Webhook URL for the operator's own workspace channel (or a full Slack App if
  two-way interaction is needed, not just outbound alerts) — this URL is a secret; anyone holding it can
  post into that channel, treat it with the same care as an API key.

**Ad/marketing pixels (only the ad platforms this business actually runs paid campaigns on — most
projects need none of these either):**
- [ ] Google Tag Manager container ID, and inside it, whichever tags are actually needed (Google Ads
  conversion tag, etc.) — GTM as one container is usually cleaner than wiring each vendor's tag
  separately.
- [ ] Meta/Facebook Pixel ID (Meta Business Manager).
- [ ] X (Twitter) Pixel ID (X Ads account).
- [ ] TikTok Pixel ID (TikTok Ads Manager).
- [ ] Confirmed, in writing from the stakeholder, which jurisdiction's consent rules apply (scaffolding
  question 15) — this determines whether these pixels need to sit behind a real opt-in consent gate
  before firing, not just a cookie notice banner that doesn't actually block them.

**Self-generated secrets (no third-party signup — but still real, unique values, not left as a
scaffolded placeholder):**
- [ ] Session/auth signing secret(s) — random, unique per environment (dev/test/production each get
  their own, never share one across environments).
- [ ] Any internal signing secret the build introduces (a cron job's bearer secret, a signed-link
  secret for emailed action links, etc.) — same rule, random and unique per environment.
- [ ] Every bcrypt (or other `$`-delimited) hash placed in a `.env` file must have its `$` escaped as
  `\$` — an easy-to-miss step that silently corrupts the hash in some loaders (Reliability Pattern #4).

**Content & legal inputs (cross-references Content Dependencies, below, and scaffolding questions 10-11,
15 above)** — not credentials, but block launch exactly the same way if missing: real photography, real
testimonials/case studies, real pricing, a real business address/contact for legal pages, and answers to
which consent/disclosure documents this specific industry requires.

**A note on environment variables, since this is where most of the above actually lands:** local
`.env.local`/`.env.test` files are gitignored and never travel with a git merge, including across a
worktree (Reliability Pattern #23) — after any merge that introduces a new required env var, explicitly
reconcile it into every working directory that needs it, not just the one it was developed in. Pull
real production values with the hosting platform's own CLI rather than re-typing them by hand, and
inspect the raw pulled file for corruption (a stray `\n` suffix, a mangled `$`-containing secret) before
trusting it (Reliability Patterns #4, #11).

---

## Content Dependencies (blocking — cannot be fabricated by an AI coding tool)

List what must be supplied by the business before Phase 1 can ship to production — these are content
prerequisites, not implementation details. Common examples: real photography/video, testimonials or
case studies, founder/company bio copy, real outcome statistics or proof claims used in headline copy
(never ship a placeholder stat as if it were real — that's a truth-in-advertising exposure), and any
signed consent/disclosure documents identified in scaffolding question 10 above.

Development may proceed against clearly-labeled placeholder content (e.g. `[PLACEHOLDER — pending]`
alt text, obviously-fake stat values) but nothing placeholder may reach production.

**Fabrication risk is not one bucket — tier it, don't apply one blanket rule:**
1. **Marketing-copy embellishment** (tone, adjectives, framing of real facts the business confirmed) —
   normal copywriting, not fabrication.
2. **Specific quantified claims** (a stat, a client count, a percentage result, a "X years
   experience") — never invent these even as a "placeholder" that reads as real; either get the real
   number or use visibly-fake placeholder styling until it's supplied.
3. **Professional credentials, certifications, testimonials attributed to a real or implied real
   person** — hard stop, no exceptions, no "just for now" version, *from your own inference*. This is
   the one category with real legal/professional exposure (truth-in-advertising, professional-licensing
   bodies, defamation-adjacent risk if a fabricated quote is later found), not just a content-quality
   issue. This is a hard stop against *you* deciding it's fine — it is not a hard stop against the actual
   stakeholder (the person from scaffolding question 12 who approves content) making that call for their
   own business after you've named the risk plainly. If the stakeholder explicitly asks for fabricated
   testimonials, don't quietly comply and don't quietly refuse — state the specific exposure (truth-in-
   advertising, defamation-adjacent risk if it surfaces later) and let them decide with that in view. If
   they confirm, proceed; it's their business and their risk to accept, not yours to override on their
   behalf.
Before writing any homepage copy, sort each claim into one of these three tiers rather than asking
once "is this okay to write" — an AI coding tool defaulting to the strictest tier for everything
produces flat, hedge-everything copy; defaulting to the loosest tier for everything is how tier-3 claims
slip through unnoticed.

**Sourced photography needs its own screening pass, separate from the tiers above** — those are about
claims *you'd write*, not risks hiding in images the stakeholder hands you. Before using any supplied or
sourced photo, check for: a competing business's name or logo visible in the shot (common in stock
"product mockup" photography); a real, identifiable person's name printed or visible anywhere in frame
(a name tag, a monogram) — using it implies that specific real person is affiliated with this business,
which is its own false-affiliation risk even when the photo is otherwise perfectly fine; a clinical or
professional procedure the business doesn't actually offer (a medical-looking treatment shot is not
"generic spa content" if the business isn't licensed for it); and another real, identifiable business's
own storefront or interior (a stock photo can still be a specific real place, not just an anonymous
generic "spa lounge"). None of this is about photo quality — it's about a photo silently carrying a
factual claim ("this happens here," "this person works here," "this is our space") the business never
made.

---

## Brand Identity

Decide first: is this a **founder-led personal brand** (the owner/practitioner IS the brand — solo
trainers, consultants, creators, boutique practices) or a **company/product brand** (the business is
the entity, not one person — most SaaS, retail, multi-location businesses)? This changes voice (1st
person "I" vs. company voice "we"), photography requirements (real founder photography vs. product/
lifestyle photography), and how testimonials are framed.

**Archetype:** Pick one primary (+ optionally one secondary) from the twelve brand archetypes —
Hero, Caregiver, Sage, Magician, Ruler, Creator, Explorer, Rebel, Lover, Jester, Everyman, Innocent —
based on what the audience actually needs from this brand (authority? comfort? transformation?
belonging?). Don't default to Hero because it's common; derive it from the audience and problem. **This
selection is mandatory for every industry, including ones that feel "boring" or purely functional (B2B
logistics, insurance, accounting, industrial suppliers) — a dry vertical still has an audience with real
emotional needs (trust, certainty, competence, relief from risk), and skipping the archetype exercise
because a business "isn't really a branding kind of business" is exactly how generic output happens.**
State the reasoning explicitly before locking it in: *this audience needs [authority/comfort/
transformation/belonging/etc.] because [specific reason tied to their actual situation]* — a silently
picked archetype with no stated reasoning is not verifiable and likely defaulted to Hero out of habit.

**Guide, not Hero — a required distinction (Donald Miller's StoryBrand framework), applied through
every piece of story-shaped copy regardless of industry.** This archetype governs personality, tone,
and visual language for the brand itself — it is a completely separate question from *narrative role*
in the actual copy. In every piece of story-shaped copy (hero section, pain-point block, testimonials,
CTAs — for ANY business, from a children's toy brand to an industrial B2B platform), **the customer is
always the hero of the story; the brand is only ever the Guide.** A Guide earns that role through two
things, both of which must show up in the copy: **empathy** (the Frustration/Inefficiency lever below —
proof the brand understands the customer's specific struggle) and **authority** (real credentials,
results, testimonials — proof the brand can actually help). This applies with extra force when the
chosen archetype is literally "Hero" — that label describes the brand's *personality* (bold, decisive,
action-oriented tone), not license to write copy where the business is the one who struggles, acts, and
triumphs. If a headline reads like it's about the brand's own journey rather than the customer's, it's
drifted out of the Guide role regardless of which archetype was picked.

**This is a hard constraint, not a style preference — verify it explicitly, don't just aim for it.**
Donald Miller's own StoryBrand AI tool is built with over 100 pages of rules that mechanically refuse to
let generated copy cast the brand as the hero; treat every headline, CTA, and sound bite drafted from
this doc the same way, for every industry, not only the emotionally-obvious ones. Before finalizing any
piece of copy, run it through this check and state the verdict out loud, don't just silently write the
copy and move on: *whose sentence is this — the customer's or the brand's?* ("We've helped thousands
transform" fails; "Stop Exercising. Start Transforming." passes, because it's a command directed at the
customer, not a claim about the brand. In a B2B example: "We deliver enterprise-grade reliability"
fails; "Stop firefighting outages at 2am" passes, same rule, different register.)

**Color theory — the same explicit-reasoning requirement applies to every industry, not just the ones
in the archetype table below:**
- Base color: `[dominant background — dark, light, or a specific saturated tone; derive from tone, not
  habit]`.
- Primary accent: `[one color]`, used ONLY for the single most important action per screen (primary
  CTA, active state, key callouts) — never spread across decorative elements.
- Secondary accent (if the product has data/functional UI — dashboards, charts, statuses): `[one
  color]`, restricted to that functional role, never used for marketing CTAs.
- Every color choice MUST survive this explicit check, stated for the record, not silently assumed:
  "does this serve the context, or did I default to it?" (a law firm with a neon gradient destroys
  trust; a kids' product with a muted corporate palette feels dead; a funeral home with a bright
  saturated palette reads as disrespectful; a children's app with a restrained two-tone palette feels
  lifeless to its actual audience.) An industry not resembling any of these examples still requires this
  same explicit check run fresh — there is no industry exempt from it.

**Typography:** Pick a distinctive display font + a refined body font — avoid Arial/Roboto/Inter/
system fonts and avoid whatever the *previous* project used, so output doesn't converge toward a
default "AI house style." The pairing should encode something true about the brand (e.g., an
authority/warmth duality, a technical/human duality) rather than being decorative — state explicitly
what duality or quality each project's pairing encodes, the same way the archetype and color choices
above must be explicitly justified, not just picked because it "looks nice." Typography is part of
*voice made visual* — it should read as consistent with the written copy's tone (a playful, rounded
display face paired with clinically terse copy is its own kind of inconsistency, the same class of
problem as inconsistent brand voice below).

**Illustrative examples — method only, never copy an answer wholesale into a different project.** Note
these examples assume a Western audience's color associations (e.g. white = purity, red = urgency) —
if the actual audience skews to a different cultural context, re-derive color meaning for that
audience rather than assuming these hold:

| Industry | Plausible archetype | Plausible palette direction | Why |
|---|---|---|---|
| Personal trainer / coach | Hero + Caregiver | Dark, high-contrast, one energetic accent | Transformation + support duality; energy signals intensity |
| Beauty salon / hair / makeup studio | Lover + Magician | Warm metallics (rose gold/champagne) + one saturated jewel accent (blush, berry, or deep plum), soft glow/reflective textures | Sensory indulgence + the transformation "reveal" moment — mirrors the literal mirror-and-vanity-light experience of the service |
| Estate/trusts law firm | Sage + Ruler | Deep neutral (navy/charcoal), muted single accent, generous whitespace | Authority + calm competence; a neon accent would destroy trust |
| Children's education app | Innocent + Jester | Bright, saturated, multiple playful colors (exception to "single accent") | Playfulness IS the product here, not decoration |
| Funeral home / end-of-life care | Caregiver + Sage | Soft warm neutrals, low-saturation accent, no dark/high-energy palette | Comfort and dignity; intensity would feel disrespectful |
| Luxury real estate | Ruler + Creator | Deep base + one metallic/muted accent, huge negative space | Restraint reads as exclusivity, not more color |
| Fintech / B2B SaaS | Sage + Ruler (or Magician if AI-forward) | Cool neutral base, precise single accent, a distinct secondary color reserved for data/charts | Trust + technical precision |
| SaaS / software product (general) | Sage + Everyman | Light neutral base, one confident accent (indigo/teal), product screenshots as the hero visual instead of lifestyle photography | Users live inside the product for hours — clarity and transparency build trust faster than decoration |
| E-commerce / DTC retail | No default — depends entirely on product category (Explorer+Creator for outdoor/adventure gear, Rebel for streetwear, Lover+Innocent for handmade/artisanal goods, Ruler+Magician for premium tech) | No default — audit the actual product photography first; the palette must let the product lead, not compete with it | The product IS the visual identity; the site's job is to recede and let it read clearly |
| Artisan food / craft brand | Creator + Everyman | Warm organic tones, tactile/handmade texture cues | Authenticity outperforms polish here |

Two projects in the same list row still shouldn't end up identical — audience specifics (a boutique
family law firm vs. a corporate M&A firm are both "Sage + Ruler" but should not share a palette) still
require running Step 1/Step 2 above fresh. Note also that "transformation" alone doesn't determine the
answer: a personal trainer and a beauty salon are both selling transformation, yet land on opposite
archetypes and palettes (effort/discipline vs. indulgence/glamour) — derive from the *nature* of the
transformation and the audience's relationship to it, not just the category of business. The table
shows the method produces *different* answers per context, not a lookup table to select from.

**For status/luxury-adjacent positioning (Ruler-leaning, or any brand where the buyer is partly buying
how they'll be perceived), keep the status motivation implied, never stated directly.** A luxury buyer
won't admit — even to themselves — that status is part of the purchase, so copy that says it outright
("show everyone how successful you are") asks them to confess something they'd rather not confess, and
it backfires. Say what the product does with total precision and restraint instead, and let the status
payoff stay implicit in the specificity itself.

**Brand content requirements:**
- If founder-led: real photography/video of the actual person, first-person copy voice, a dedicated
  bio/story section, testimonials naming the founder specifically.
- If company/product-led: consistent product photography/UI screenshots, company voice, case studies
  naming real (or realistic placeholder) customers.

**Voice consistency — verify explicitly, across every page, not just the hero.** Once the founder-led
vs. company-voice decision above is made, every piece of copy on the site — hero, pain-point block,
testimonials framing, pricing copy, footer, error/confirmation messages, even transactional email
subject lines — must read as written by the same speaker in the same register. Before considering
copywriting done, do an explicit pass reading every page's copy back to back and check: does the "I"/
"we" choice stay consistent, does the vocabulary level stay consistent (a casual, playful hero
shouldn't hand off to stiff legalese-adjacent body copy with no register shift explained), and does the
tone match the archetype and PEACE sound bites locked earlier rather than drifting toward generic
corporate-safe phrasing under time pressure. This applies to every industry — a dry, technical B2B
product still has one consistent voice, not "features page voice" and "marketing page voice" as two
unrelated registers.

---

## Messaging & Emotional Positioning

**Framework: Problem → Agitate → Solve**, built on three emotional levers appropriate to the audience —
commonly Fear (cost of inaction / what happens if nothing changes), Frustration (past failed attempts
with competitors or alternatives), and Success/Aspiration (the identity or outcome they actually want).
For B2B/enterprise contexts, relabel as Risk, Inefficiency, and Confidence/ROI — same structure,
different vocabulary.

**Underneath that, Donald Miller's finer-grained PEACE structure** — Problem, Empathy, Answer, Change,
End Result — is what actually produces short, sayable sound bites, not paragraphs, and it is mandatory
for every industry, including the ones where "we don't really do emotional messaging" feels true at
first — a payroll platform's buyer still fears an audit, still resents the last vendor's downtime, and
still wants to feel competent in front of their own boss; PEACE finds that even when the surface tone is
dry and technical. Empathy is its own explicit line, not just a tone that colors the Frustration copy: a
literal sentence like "We know how that feels" earns Guide status faster than an empathetic *tone*
implied across longer copy. Draft one short sound bite per PEACE step, filled in explicitly — not left
as an internal exercise — before writing the fuller page copy:
- Problem: `[the one problem, stated as a single sayable sentence]`
- Empathy: `[a literal sentence proving the brand understands the struggle — not a tone, an actual line
  of copy that could appear on the page]`
- Answer: `[what the brand actually does about it, stated plainly — no jargon]`
- Change: `[who the customer becomes / what changes for them once they act — see Success/Aspiration
  below, same idea from a different angle]`
- End Result: `[the concrete, specific outcome — not a vague "success," a real stated result]`

Each sound bite should be sayable out loud at a cocktail party, not read off a page — the fuller page
copy elaborates these five lines, it doesn't replace them, and every one of the five must exist in
writing before the fuller copy starts, for every project regardless of how technical or emotionally
"dry" the industry seems on the surface.

**Own one problem, not three.** The core positioning sound bite must commit to a single problem — "the
more problems you illustrate, the less effective your messaging is." A pain-point block on the page can
still use a few bullets to make that one problem concrete and specific, but they should read as facets
of one named problem, not three equally-weighted, unrelated complaints. If the draft can't name what
the *one* problem is in a single sentence, it hasn't been picked yet.

**Clarity beats cleverness — a hard rule, not a style preference.** The core sound bites (headline,
tagline, primary CTA) must be jargon-free even when the business is deeply technical — "does the
average customer know what a kilowatt is?" Technical vocabulary can appear in supporting copy to
demonstrate real authority (see Guide/Hero above), but never in the line meant to be remembered and
repeated.

Fill in per project:
- The one problem being owned: `[a single sentence — not a list]`
- Fear/Risk: `[the consequence of staying stuck with the owned problem above — not a disconnected
  scare]`
- Frustration/Inefficiency: `[what they've already tried that failed them — facets of the owned
  problem]`
- Success/Aspiration: `[don't stop at the literal outcome — state who the customer *becomes*.
  "You're not selling the product, you're selling the identity of the person who has it" (Miller) — a
  feature/outcome list is the proof, the identity is what's actually being sold]`

**Where this plugs into the page:** hero headline (Success), a pain-point block right after the hero
(Frustration, 2nd person, elaborating the one owned problem), any cost/value calculator (reframe as
cost of inaction, not just price), proof sections (curate so the set hits all three emotional beats —
explicitly at least one Fear/Risk-led, one Frustration/Inefficiency-led, and one Success-led piece, not
three that all sound the same), CTAs (identity/outcome language over generic "Sign up now").

**A Simple Plan, visibly on the page.** Near the primary CTA, include a short, numbered plan — 2 to 4
steps ("1. Book a call. 2. Get your plan. 3. Start [outcome].") — stating exactly what happens after
someone acts. This is a specific, proven anxiety-reducer (StoryBrand's "plan" step): a visitor who
can't picture what happens next after clicking a CTA hesitates more, regardless of how good the rest of
the page is. Every project in this portfolio needs this element; it's currently missing from all of
them.

**Guardrail:** fear and urgency copy stays honest — no scare tactics, no fabricated scarcity, no
dark-pattern trial/billing flows. Any stat or results claim used in proof sections (e.g. "X% of
customers achieve Y") must be a real, evidenceable number before launch, not placeholder copy left in
by habit — unverified results claims are a truth-in-advertising exposure once live.

If the business offers a downloadable lead magnet or any per-user-generated asset (a PDF, a report, a
personalized plan): decide upfront whether it's pre-written in a small number of static variants
(cheaper, reliable, reviewable) or generated live per request (flexible, but carries cost, latency, and
review-liability implications if the content gives advice in a regulated-adjacent area like health,
finance, or legal). Lock one; don't leave it ambiguous.

---

## Visual Design Direction

### Step 1 — Context-driven reasoning (do this before any aesthetic choice)
- Domain: `[what is this business, concretely]`
- Audience: `[who uses this, and what visual language do they already trust or distrust]`
- Tone: `[derive from domain+audience — don't pick arbitrarily; state the derivation out loud: "because
  the audience is X and the domain is Y, the tone must be Z" — a tone chosen without a stated reason is
  indistinguishable from a habit-driven default, and this applies identically whether the domain is
  emotionally rich (a wedding photographer) or dry and functional (a payroll platform) — every domain
  has a correct tone, "neutral" is a choice too and must be justified the same way as any other]`
- Competitor check: look at 2-3 real competitor sites in this exact niche before finalizing direction —
  it surfaces both the generic default to deliberately break from (Step 2 below) and genuinely
  load-bearing conventions the audience already expects (e.g. certifications displayed prominently in
  fitness/coaching niches) that would otherwise get cut as "just decoration."
- Visual appropriateness check: does each visual choice survive "does this serve the context?"
- Tone-voice consistency: the tone locked here must be the same tone the Messaging section's PEACE
  sound bites and the Brand Identity section's voice-consistency check are written in — three different
  sections describing one tone, not three independently-chosen tones that happen to share a page.

### Step 2 — Break the probability bias
Generate five design directions, ranked most-generic/expected → most-unexpected/distinctive:
1. `[most probable/generic direction for this industry — likely template-shaped]` — scrutinize, likely
   reject or cherry-pick only individual elements that survive the context check.
2. `[still-common direction]`
3. `[a distinctive but appropriate direction]`
4. `[a less common direction — different medium/material/reference than the others]`
5. `[most unexpected direction that could still genuinely serve the context]`

Cherry-pick across all five — don't just take #3-5 wholesale, and don't reject #1-2 outright if a
specific element within them genuinely serves the context. Combine deliberately into one direction.
State which tiers were rejected and why, and which elements were kept, so the reasoning is auditable.
Log the strongest direction that was *not* chosen, so a future revision of this brand doesn't drift
back to a generic default out of habit.

**Chosen direction:** `[tone name]` — `[one paragraph describing it, including explicitly which of the
five Step 2 directions it draws from and why — this paragraph is the auditable record of the reasoning,
not just a label]`

**Typography (locked):** `[display font]` for `[which moments]`, `[body font]` for `[which moments]`.

**Color & atmosphere:** `[texture/depth treatment — tie it to something specific to the domain, not a
generic "grain overlay" or "gradient mesh" applied out of habit; state explicitly what domain-specific
thing it's tied to]`.

**Spatial composition:** `[asymmetry / overlap / diagonal flow / grid-breaking elements / negative
space vs. density — describe the actual layout logic and state why it serves this domain/audience, not
just "modern and clean"]`.

**Motion:** one orchestrated page-load moment (staggered reveal) over scattered micro-interactions;
scroll-triggered and hover states that surprise, matched to the chosen tone's intensity. Before locking
a specific effect, check whether it requires a paid plugin tier of the chosen animation library (e.g.
GSAP's SplitText sits behind Club GreenSock) — prefer a free-tier implementation (manual DOM splitting,
CSS-only) unless the paid tier is explicitly budgeted.

**Differentiation — the one unforgettable thing:** `[the single signature interaction or visual moment
someone will remember and describe to someone else]`.

### Step 3 — Build in HTML/CSS/JS first
Prototype the aesthetic layer in plain HTML/CSS before porting into the target framework — the design
lives at the CSS layer; framework conversion is mechanical, the design thinking is not.

### Step 4 — Curate and verify
Review as a senior designer would: UX review (does the layout guide the eye, is hierarchy clear, are
interactive elements discoverable), visual design review (composition, harmony, clear identity).
Verify against the actual rendered output (screenshot or browser), not against what the code should
theoretically produce. Iterate on real pixel values. Check at least one width in the 640-1024px tablet
band, not just phone and desktop bookends — a layout can look correct at both extremes and still break
specifically in between (Reliability Pattern #22).

**Constraints:** `[framework/perf/accessibility requirements — e.g. Lighthouse ≥ 90 mobile, WCAG
contrast, mobile-first]`.

---

## Phase 1 — Marketing Site + Core Conversion Action (MVP)

- Hero: `[headline strategy tied to the Success/Aspiration emotional lever]` + single primary CTA.
- Pain-point block (Frustration lever), directly after the hero, before trust content.
- Core conversion mechanism: `[booking / demo request / purchase / signup — whatever this business's
  primary action is]`.
- Trust content: `[testimonials / case studies / before-after proof / reviews — whatever fits]`,
  curated across the three emotional levers.
- Site navigation: every section reachable, and the primary CTA reachable again, without relying on a
  visitor scrolling back up by hand — even on a single-page, anchor-scroll design (Reliability Pattern
  #34). Not optional, and not satisfied implicitly by the page just existing.
- **Acceptance criteria:** `[Lighthouse target, core flow completable end-to-end on mobile, brand
  voice consistent throughout]`.

## Phase 2 — Transactions (if applicable)

- `[payment/checkout flow, subscription handling, disclosure requirements — omit this phase entirely
  if the business doesn't transact online]`.

## Phase 3 — Authenticated Area (if applicable)

- `[client portal / dashboard / account area — omit if the business has no logged-in user surface]`.

---

## Admin Dashboard (stakeholder-facing)

Every project needs a way for the business owner to see what's happening without reading the database
directly — bookings/leads, revenue, and the handful of KPIs that actually matter for this specific
business. But **check what's already covered before building anything custom.** A locked third-party
platform (a booking system, a payment processor, a CRM) usually ships its own operator dashboard —
Calendly shows its own bookings, Stripe shows its own revenue, Fresha shows its own staff/booking
management. Building a parallel custom view of the same data is wasted scope and a second place for
that data to drift out of sync. Custom admin work should focus only on what no locked platform already
covers:

- **Data that spans multiple systems** — e.g. a booking plus its intake-form responses plus that
  customer's history, when the booking platform and the form live in different places.
- **Content management** nothing else provides — portfolio/testimonial curation, blog/article CRUD,
  service-menu edits. If the business owner will realistically want to change homepage copy/photos/
  pricing without a code deploy, an admin-editable content layer is worth the build cost: one table
  keyed by section (a JSON blob per section, not one column per field — sections have genuinely
  different shapes and a flexible column avoids a migration every time a section's fields change), a
  server-side read helper that falls back to the in-code default when no row exists yet (so nothing
  breaks before the owner has edited anything, and rollout needs no data backfill), and one generic
  schema-driven editor form (a small set of field types — text/textarea/number/list/image — covers
  nearly every real section) rather than a bespoke editor per section. Keep this scoped to *content*,
  not app logic — an interactive feature's framing copy (headline/subhead) can be admin-editable while
  its actual mechanism (calculator math, booking logic) stays in code. **Generate the server-side save
  validation from the exact same field schema the editor UI renders from** (one small mapper: text →
  `z.string()`, a list field's "exactly N items" constraint → `.length(N)`, etc.) — a separate, looser
  server-side check (e.g. "accept any JSON object") lets a save silently violate the UI's own documented
  constraints and reach the DB, breaking the public page render with no guard at all. One schema, read
  by both the form and the API route, is what actually keeps them from drifting apart.
- **Operational scheduling data, if the booking system was self-built** — recurring availability (which
  days, what hours) and one-off exceptions (holiday closures, vacation) are both things a third-party
  scheduler would have handed the owner for free, so a self-built one has to build them too, not just the
  booking flow itself (Reliability Pattern #35). This is functionally distinct from the copy/photo
  content editor above — it's operational data with its own validation shape (day-of-week rules, date
  ranges), not another content-schema section — but it belongs in the same admin surface for the same
  reason: the owner needs to change it without a developer.
- **Website-specific funnel analytics** — visitor → core-action-started → core-action-completed. No
  third-party booking/payment tool can see this, because the visitor hasn't reached their system yet;
  this is exactly what the conversion events from the Locked Tech Decisions' Analytics entry are for.
  An events table nobody ever looks at isn't useful — the dashboard is where it gets read.

**When content management needs more than one row per section — a block-registry model.** The
one-table-per-section approach above is the right default: less to build, less to get wrong, correct
for a fixed, small set of one-of-a-kind sections that won't be reordered or duplicated. Escalate past it
only when the business genuinely needs real composition freedom the fixed model can't give — adding or
removing a whole section without a deploy, using the same block type more than once (a second
testimonial block, an extra stats section), or reordering the page itself, not just editing what's
already there. Validated end-to-end on a real project (richardparkes.com, 2026-09-04); full design
rationale and rollout sequencing in that project's
`docs/superpowers/specs/2026-09-03-canvas-block-builder-design.md` if a deeper reference is useful.

- **Shape**: a block-*instance* table, not one row per section — `id`, `block_type` (not unique, unlike
  the fixed model's section key — this is what allows two instances of the same type), `variant`
  (nullable — an optional pre-built layout alternative for that block type, e.g. text-left vs.
  text-right), `content` (jsonb, same reasoning as the fixed model), `visible`, `sort_order`,
  `updated_at`.
- **A block registry** — one module mapping each `block_type` string to its component, default content,
  and field schema. Reuse the exact same field-schema vocabulary (text/textarea/number/list/image) and
  the same schema-generates-both-the-form-and-the-server-validation discipline as the fixed model above
  — this is a different table shape, not a different content-editing philosophy.
- **The public page renders an ordered list of block instances** (`blocks.filter(b => b.visible).map(
  renderBlock)`, sorted by `sort_order`) instead of one fixed section per named key. An unregistered or
  unrecognized `block_type` must be skipped, not thrown — one bad or orphaned row must never take the
  whole homepage down.
- **Migrating an existing fixed-schema site onto this model is non-destructive** — copy rows into the
  new table, leave the old table and its rows untouched (a real rollback path if anything's wrong), and
  push the new table's schema to local dev, local test, *and* production separately before any code
  reads from it (Reliability Pattern #21 — this is exactly the mistake class that pattern exists to
  prevent, and it's at its highest-stakes here since a page-render migration is customer-facing).
- **Once admin gains structural power (add/remove a block, change its layout variant), split that from
  day-to-day content editing behind two permission tiers**, not one flat "admin" role: a lower-trust
  role (whatever a business owner or day-to-day operator uses) can edit content/visibility/reorder; a
  higher-trust role (an agency, a technical lead, whoever actually owns the site's structure) can
  additionally add, remove, or restyle a block instance. Enforce this at **both** the UI (hide the
  controls a lower-trust role shouldn't see) **and** the API (the route itself must reject the
  structural action for the lower-trust role) — a UI-only restriction is not a real security boundary,
  only a convenience; confirmed as a real gap on richardparkes.com (the API initially allowed what the
  UI had already stopped showing).
- **The one hard boundary that keeps this from undermining a locked Brand Identity: free composition,
  never free positioning.** A block instance's *content* is editable, its position in the page's
  top-to-bottom order is editable, and (if the block type defines one) its layout *variant* is
  editable — but the actual visual design of each block type (which fonts, which colors, spacing,
  motion) stays locked in that block's component code, never admin-editable, and there is no
  pixel/x-y canvas, no free-form drag-anywhere placement, no per-instance color/font override. An admin
  content layer built on this pattern edits *what* shows and *in what order*, never *how it looks* —
  the moment "how it looks" becomes admin-editable, the whole point of a locked Brand Identity (Brand
  Identity section, above) is gone.

**Navigation structure — flat by default, escalate only when content actually grows past it.** A
one-page scrolling dashboard (stats up top, a status list, a content editor below) is the right default
for a small business — resist adding a side-nav/multi-page app shell just because "dashboards usually
have one." That default stops being right once the page holds several genuinely separate concerns that
don't share context (a stats overview *and* a full bookings/customer list *and* deep analytics
drill-downs *and* a growing content editor) — not sooner. If it is warranted later, treat that navigation
itself as interaction chrome (the UI Components entry in Locked Tech Decisions, above): use an accessible
nav primitive restyled to the project's own tokens, not a bespoke sidebar built from scratch, and don't
build it ahead of the content that would actually justify it — deciding from real, grown content beats
guessing at scaffold time.

If a custom dashboard is warranted, gate it behind the same admin auth as the rest of the authenticated
surface (see the Locked Tech Decisions' Auth entry) — never a public route, and never the same login as
a regular customer/client account.

---

## Reliability Patterns (hard-won — verified against real incidents in prior builds, don't repeat them)

These aren't hypothetical risks — each one caused a real production failure in a sibling project before
being identified. Apply wherever the pattern is relevant, not just in an explicitly named feature.

1. **Serverless background side effects must not be fire-and-forget.** Any email/webhook/notification
   triggered from a request handler and not awaited before the response returns can be silently killed
   mid-flight — the execution context can freeze the instant the response is sent. Use the platform's
   supported "run after response" mechanism (e.g. Next.js's `after()`), never a bare
   `promise.catch(console.error)`.
2. **No single silent point of failure for anything a core flow depends on to notify a user.** If a
   transactional email/SMS provider's key silently starts failing, every confirmation can stop sending
   with zero visible symptom — the flow still looks like it "succeeded" from the user's side. Configure
   a real fallback provider that retries on actual send failure (not just once at config-selection
   time), and include a "test connection" action, not just "is a key present." If even the fallback
   provider fails, the failure needs a channel that doesn't depend on the same pipeline that's already
   down — alerting a human over email when email itself is what's broken doesn't help. A small DB table
   of failed notifications, surfaced on whatever admin/operator dashboard already exists, is enough for
   a solo-operator-scale app; it doesn't need a second messaging integration just to report on the
   first one failing.
3. **Filter bots out of analytics/pageview tracking server-side, before a row is ever written.** Bot
   traffic pollution in a pageviews table is very hard to clean up retroactively — nothing in a stored
   row proves it came from a bot once it's already in the table.
4. **Escape `$` in any bcrypt (or other `$`-delimited) hash stored in a `.env` file.** Many `.env`
   loaders do `$VAR`-style expansion and will silently truncate/corrupt the hash, breaking
   credential-based auth in a way that's hard to diagnose. This isn't limited to the app's own runtime
   loader — confirmed on this project with a test runner too: a plain `dotenv.config()` call (which does
   NOT itself do `$`-expansion) loaded an unescaped hash correctly, but the value was then handed to a
   multi-step shell command (`next build && next start`, Playwright's `webServer.command`) as an
   environment assignment — and *that* shell interpreted `$xu5...`-shaped fragments as variable/
   positional-parameter references, silently dropping most of the hash before the server ever started.
   Escaping with `\$` in the source `.env` file fixed it, because the intermediate shell strips the
   backslash and leaves a literal `$` rather than expanding it. Any tool that shell-invokes a
   multi-command string with env values sourced from a `.env` file is a candidate for this same failure,
   not just the framework's own dev/build process. **The escaping is context-specific, not a property of
   the hash itself — undo it the moment the value moves to a storage path with no shell involved.**
   Confirmed on a real deploy: a bcrypt hash generator that prints `\$`-escaped output (correctly, for
   pasting into a `.env` file) was pasted as-is into a cloud host's environment-variable CLI/API (Vercel).
   That path never invokes a shell against the value — it stores the literal string — so the backslashes
   became part of the stored hash, and `bcrypt.compare` silently failed against every login attempt with
   no error anywhere, only a generic "invalid credentials" response. Before storing a `$`-delimited secret
   anywhere, know which of the two contexts you're in: a `.env`/shell-sourced file needs the `\$` escaping,
   a cloud provider's env-var CLI/API/dashboard needs the raw, unescaped value.
   **This exact pattern was hit live again in a later project, despite being fully documented here
   beforehand** — proof that prose documentation alone doesn't self-enforce. Where a pattern has a
   mechanical, checkable signature like this one (a `$`-shaped secret sitting unescaped in a `.env*`
   file), prefer an actual tooling check over relying on this description being read and remembered: a
   lint step or pre-commit hook that greps tracked and local env files for an unescaped `$` adjacent to
   anything hash-shaped would catch this before it ever reaches debugging.
5. **Webhook idempotency needs two layers.** Dedupe on the provider's own event ID (a
   processed-events table), AND guard the actual state-changing update with a
   `WHERE status != 'already-fulfilled'`-style condition — so a retried delivery is a genuine no-op,
   not a double-fulfillment, even if the event-ID layer is somehow bypassed.
6. **Any suppression/exclusion list (opt-out, DNC, banned-user) must be checked at every point an item
   could be shown or transacted** — at listing/display time AND at final checkout/transaction time —
   not just once at signup.
7. **Database discipline (Postgres/Prisma or equivalent):** every new query filter/sort pattern needs a
   matching index — foreign keys are NOT auto-indexed by default. Every list endpoint needs a cap or a
   bounded date range; never "fetch everything, filter client-side." A table meant to hold exactly one
   row (a settings singleton) needs a DB-level uniqueness guard, not just app-level discipline assuming
   nothing ever inserts a second row.
8. **Abandoned-checkout/abandoned-booking cleanup must re-verify against the payment provider directly
   before deleting or expiring anything** — a locally-stored status flag can be stale if a webhook was
   delayed or lost. A real completed sale must never be silently discarded because of a missed webhook.
9. **When building from an existing planning/business document, verify its claims — especially
   checklist/status items — against the actual current codebase before treating them as ground truth.**
   Planning docs go stale; code is the real source of truth.
10. **Verify schema/migration changes against real data, not just a clean type-check.** After any
    schema change, exercise the actual affected endpoints with real inputs, and for any new constraint,
    deliberately try to violate it to confirm it's actually enforced.
11. **`vercel env pull`-sourced values can carry a literal `\n` suffix** (the two characters `\` and
    `n`, not an actual newline) baked into the string. Confirmed on a sibling project's `.env.local` —
    it silently broke Cloudflare Turnstile and affected several other API keys/webhook secrets pulled
    the same way. After any `vercel env pull`, inspect the raw file for a trailing `\n` on each value
    before trusting it — don't assume a pulled env file is clean.
12. **Never eyeball WCAG contrast — compute it.** A color that "looks dark enough" or "looks light
    enough" can fail outright, and the single most common real failure is the most common default
    choice: white text on a bright/saturated accent color. Before locking in any text/background color
    pairing, convert to sRGB and compute the actual relative-luminance contrast ratio (convert from
    OKLCH/HSL first if that's the working color space) — don't assume the target level (AAA by default —
    see the Accessibility constraint below) is satisfied just
    because it's stated as a requirement elsewhere in this doc. This caught a real, live 2.05:1 contrast
    failure sitting on a hero headline's single most prominent word in a sibling project, undetected
    across multiple prior passes until the math was actually run instead of assumed — and a "this color
    is already validated" claim in another sibling project's own docs turned out to have never been
    checked at all. Do this for every locked color decision, not just the ones that look risky.
13. **In a React Server Components framework, never import a named export from a `"use client"` file
    into a server-only module.** It can silently resolve to `undefined` at runtime instead of erroring
    at build time (confirmed in Next.js App Router/Turbopack) — e.g. a server-only admin seed script
    importing a component file's exported default-content constant. If a value needs to be shared by
    both a client component and a server-only consumer, put the shared type/constant in its own plain
    module with no `"use client"` directive, and have both sides import from there. The same boundary
    bug has a second form: a client component importing a *type* from a module that also does
    server-only work (e.g. opens a DB connection) can pull that Node-only code into the client bundle
    and break the build — split the client-safe type/default into its own module too, separate from the
    server-only logic that uses it.
14. **A pre-launch deployment checklist catches the same handful of gotchas every time**, so make it
    literal, not a vague "review env vars" reminder: (a) any `DATABASE_URL`/connection string still
    pointing at local dev infra, (b) any secret whose value is a literal placeholder like
    `dev-only-*-change-in-production`, (c) any `NEXT_PUBLIC_SITE_URL`-equivalent still set to
    `localhost`, (d) any webhook signing secret (Stripe, etc.) still registered against a dev/local
    endpoint instead of the real deployed URL — a webhook endpoint must be (re-)registered against the
    actual production URL, producing a new signing secret, after the domain is live. Verify each one
    with a real check (a live request, a signed test payload), not by reading the value and assuming
    it's correct. This applies doubly to auth credentials and any hash/escaped-shaped secret (see
    Reliability Pattern #4): a hosting provider's env-var listing can show a value as "Set" or "Hidden"
    with zero indication it's corrupted — the only real check is the credential actually working (a live
    login attempt against the deployed app), not a CLI or dashboard confirming a value merely exists.
15. **A third-party bot-protection widget's test/dev site key can behave differently from its production
    key in ways that look like a bug but aren't.** Cloudflare Turnstile's documented "always pass" test
    key renders with no visible iframe/checkbox at all — it auto-populates a dummy token invisibly by
    design. Before treating a missing widget UI as a real defect, check the actual verification value
    (e.g. `window.turnstile` and the hidden response input) rather than only checking for the visual
    element a real key would produce. Separately: after wiring up a real key for launch, actually verify
    it landed — an env-var push during initial deployment can silently carry the test key forward into
    production if it's copied from a `.env.local` that still has it, leaving bot protection genuinely
    inert with no visible symptom. Confirmed live on this exact project: production's site key was still
    the Cloudflare test key weeks after "launch," found only by running `vercel env pull
    --environment=production` and diffing the actual site-key value, not just checking that *a* value
    was set.
16. **Next.js's `after()` throws when a route handler is invoked directly, outside a real request
    context** — confirmed empirically ("`after` was called outside a request scope"), which matters
    because App Router route handlers are otherwise plain exported functions
    (`POST(req: NextRequest)`), directly callable in a test with a constructed `NextRequest` and no
    running server. For any route using `after()` (which should be every route with a background side
    effect, per pattern #1), tests need to mock `next/server`'s `after` export to a version that still
    runs the callback — just observably, e.g. queuing its promise so the test can await it — rather than
    the real fire-later semantics that only exist inside an actual server.
17. **A dedicated test database, not per-test transactions, is the pragmatic choice at solo-operator
    scale.** Wrapping each test in a rolled-back transaction requires threading a transaction-scoped DB
    client through every function under test — invasive for code that imports a module-level `db`
    singleton directly, which is the common pattern. Instead: a second database in the same local
    Postgres instance, schema pushed once, tables truncated in `beforeEach`. This requires running that
    handful of DB-touching test files sequentially (not parallel workers), since concurrent truncation
    from different files racing the same database silently corrupts unrelated tests' state.
18. **Don't automate a third party's hosted page in an e2e suite just to reach "full coverage."** A
    payment provider's hosted checkout (or similar redirect-away flow) is realistically covered by
    splitting the work: an integration test drives that provider's webhook directly with a real signed
    test event (proving the confirmation/idempotency logic), while the e2e suite stays scoped to
    whatever flow stays on your own domain end-to-end. Driving a third party's actual page adds fragility
    (their DOM can change under you) without proving anything your own integration test doesn't already
    cover more precisely.
19. **Make an external provider's base URL env-configurable so e2e tests can point it at a local fake
    server instead of mocking application code.** A tiny local HTTP server standing in for
    Resend/SendGrid/etc., with the real SDK/fetch call hitting it, exercises the actual fallback logic
    (retry, provider-switch) end-to-end through a real browser — closer to reality than `vi.mock`-ing the
    email module inside an e2e run ever could be, and needs no real credentials. Never hardcode the
    resulting env values (even acknowledged "dev-only" ones, including a bcrypt hash of a dev password)
    directly in a tracked test/CI config file — load them the same way other test tooling does, from a
    gitignored env file, so nothing secret-shaped ever enters git history.
20. **Keep `@types/node` aligned with the actual Node version the project runs on, not whatever
    `create-next-app` scaffolded.** A mismatch (e.g. `@types/node@^20` pinned while actually running
    Node 24) can silently block installing an unrelated new dev dependency later, because that
    dependency's own peer-dependency range assumes the newer types — surfacing as a confusing
    `ERESOLVE` conflict pointing at the wrong package.
21. **A schema change pushed to local dev/test databases is not deployed until it's also pushed to
    production — the code going live and the production schema being migrated are two separate steps,
    and shipping only the first one takes the whole page down, not just the new feature.** Confirmed
    live on this project: a new table (`drizzle-kit push` run against local dev and a local test DB)
    shipped in the same commit as the code that queries it; production's database was never migrated,
    so every load of the page using that query 500'd — `relation "..." does not exist` — until caught
    via `vercel`'s runtime-error tooling and `drizzle-kit push` was re-run against production's own
    `DATABASE_URL` (pulled via `vercel env pull`, since it's not the same database as local dev/test).
    Add "push the schema to production" as an explicit step whenever a PR both changes `schema.ts` and
    is about to be deployed — it's easy to remember for the *first* deploy of a new table and forget for
    every deploy after that, since local dev already "just works" against its own already-migrated copy.
22. **A responsive layout that looks fine at the mobile and desktop bookends can still break in the
    tablet band in between — test actual tablet widths (roughly 640-1024px), not just phone and
    laptop sizes.** The specific shape that bit this project: a flex-row (or grid) layout introduced at
    an early Tailwind breakpoint (`sm:`, sometimes `md:`) combining a bounded-width text block
    (`max-w-md` or similar) with an unconstrained/large-font element (a stat counter, a big number, a
    badge) in the same row, with no `min-w-0`/`flex-1`/`shrink-0` discipline on either child. Below that
    breakpoint everything stacks (fine); at desktop widths there's enough room for both (fine); but in
    between, the row layout is active while there isn't yet enough width for both children's natural
    size — a flex item's automatic minimum width defaults to its *content's* min-content size (for
    wrapping text, that's the width of its single longest word), so the text block collapses to one word
    per line while the unconstrained element holds its full size next to a lot of empty space. Confirmed
    live on this project: a client-transformation card's Before/After copy did exactly this at 768-900px
    width specifically, worse for entries whose stat had a longer suffix ("14 months" broke harder than
    "32%") — invisible at both the mobile-stacked and desktop-spacious views a normal two-breakpoint
    check would catch. Fix by deferring the row layout to a later breakpoint (e.g. `lg:` instead of
    `sm:`) so the tablet band stays on the same stacked layout as mobile, rather than trying to patch the
    row with min-width overrides. When testing ANY multi-column/side-by-side layout, check at least one
    width in the 640-1024px band in addition to phone and desktop sizes — a tablet viewport is not just
    "mobile but bigger" or "desktop but smaller," it's a distinct width regime a layout can fail in on
    its own.
23. **Gitignored env files (`.env.local`, `.env.test`) do not travel with a git worktree merge — each
    working directory has its own separate copy, and merging a branch's code changes nothing about the
    main checkout's own copy.** A task done in an isolated worktree that adds a new required env var
    (e.g. a new role's password hash) only sets it in the worktree's own `.env.local`/`.env.test`. Once
    the branch is merged and the worktree is deleted, that copy is gone — the main checkout's files never
    had it, silently breaking whatever depends on it with no code-level symptom (tests that construct
    their own env/tokens programmatically can stay green while the real feature is broken end-to-end).
    Confirmed live on this project: a newly-added agency-role login worked throughout a worktree-based
    implementation and its own e2e run, then failed in the real app immediately after the branch was
    merged and the worktree removed — the real cause surfaced only when a human tried the feature
    firsthand, not from any test suite. After merging a worktree-developed branch, explicitly diff the
    new/changed env vars the branch's code now depends on against the main checkout's actual
    `.env.local`/`.env.test` (grep for each new `process.env.X` the branch introduced), and re-run the
    full test suite — including e2e, not just unit tests — from the main checkout itself, not only from
    inside the worktree, before considering the branch actually finished.
24. **A Vercel Cron Job's scheduled request is always a `GET`, never `POST`** — confirmed against
    Vercel's own documented example (`export function GET(request)` in their "Secure Cron Job Route
    Handler" reference). A route handler that only exports `POST` will 405 on every single scheduled
    invocation, with no error surfaced anywhere except the runtime request log (`GET /api/cron/... 405`)
    — no exception, no alert, nothing in the function's own logs, since the handler never even runs.
    Confirmed live on this project: an abandoned-checkout cleanup cron (`vercel.ts`'s `crons` config,
    scheduled every 15 minutes) was implemented as `POST` from the project's very first commit and had
    therefore likely never executed successfully in production for the project's entire lifetime — found
    only by checking `get_runtime_logs` and noticing the recurring 405, not from any test (no test existed
    for the route at all, and nothing else in the app calls a cron route directly, so nothing would ever
    catch a wrong-method handler). This one is silent in a way most bugs aren't: the route still "works"
    perfectly under manual/local testing if you happen to test it correctly, and returns a normal-looking
    405 rather than crashing, so there's no incident to notice — only a job that quietly never ran. After
    adding any `crons` entry, verify the handler is `GET` (not `POST`), and separately confirm it actually
    ran on schedule at least once via `get_runtime_logs` shortly after deploying, not just that the route
    responds correctly when called manually with the right method.
25. **Every route handler that calls `request.json()` needs it inside a try/catch, every time.** A
    malformed or non-JSON request body makes `request.json()` throw before your own validation (Zod,
    etc.) ever runs, producing an unhandled 500 instead of the clean 400 the validation layer was
    supposed to produce. Confirmed live across a single project: this exact gap was found and fixed
    independently in four different route handlers (a booking-creation endpoint, a magic-link management
    endpoint, and two admin endpoints) built at different points in the same build — the recurrence
    across unrelated routes, not just one, is what makes it worth its own pattern rather than a
    per-review catch. Wrap the parse itself: `let body; try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 }); }`, then run your schema
    validation against the parsed result.
26. **A partial unique index on a single "start time" column only prevents identical-start-time
    collisions — it does not prevent overlapping bookings of different durations.** Confirmed live: a
    booking system for a single-room business had exactly the guard this template previously
    recommended (a partial unique index on `scheduled_start`), which correctly rejected two bookings at
    the exact same start time — but a 75-minute service starting at 10:00 (ending 11:15) and a 60-minute
    service starting at 10:30 don't share a `scheduled_start`, so the index let them both through even
    though they overlap in the one room both would need. The fix is a Postgres exclusion constraint on
    the actual time range, not the start-time column alone: `CREATE EXTENSION IF NOT EXISTS btree_gist;`
    then `ALTER TABLE bookings ADD CONSTRAINT bookings_no_overlap EXCLUDE USING gist
    (tstzrange(scheduled_start, scheduled_end) WITH &&) WHERE (status IN ('pending_payment',
    'confirmed'));`. This can't be expressed in most ORMs' schema builders (Drizzle included, as of this
    writing) — apply it as a raw migration, note in the schema file that it exists in the database but
    isn't expressible there, and remember `drizzle-kit push` (or equivalent) will not recreate it if the
    database is ever rebuilt from scratch. Only relevant once two bookable items can have different
    durations — a business where every service takes the same fixed time genuinely doesn't need this.
27. **Webhook idempotency's "check if the event ID exists, then insert it" has a real concurrency race.**
    Reliability Pattern #5 says dedupe on the provider's own event ID — true, but a plain `SELECT` to
    check existence followed by a separate `INSERT` has a gap: two truly concurrent deliveries of a
    never-seen event can both pass the `SELECT` before either `INSERT` commits, and the loser then hits
    an uncaught unique-violation on its own insert — an unhandled exception, not a clean "duplicate,
    already handled" response. The fix is to make the insert itself the atomic claim: `const inserted =
    await db.insert(processedWebhookEvents).values({ id: event.id }).onConflictDoNothing().returning();
    if (inserted.length === 0) { /* genuinely a duplicate */ }`. This doesn't change the two-layer
    requirement from Pattern #5 — it's the concurrency-safe way to implement layer one specifically.
28. **A read-only availability endpoint being correct doesn't mean the booking-creation endpoint enforces
    the same rule.** A `GET /availability` route that correctly excludes closed hours and already-booked
    slots only constrains what the *client* is shown — nothing stops a stale request, a replayed request,
    or a deliberately crafted one from POSTing a time outside business hours directly to the endpoint
    that actually creates (and charges for) the booking. The same availability check the read endpoint
    uses has to run again, server-side, at the point of the actual write — never assume a client only
    submits values it was shown.
29. **A git worktree nested inside a checkout that has its own separate lockfile confuses Next.js's
    workspace-root inference**, producing `Cannot find module for page: /some/route` build failures with
    no clearer explanation. This happens because Next.js sees two lockfiles in the directory tree (the
    worktree's own, and the main checkout's, since the worktree lives inside it) and infers the wrong
    directory as the project root. Fix: set `outputFileTracingRoot` in `next.config.ts` explicitly to the
    project's own directory (`path.join(__dirname)`) rather than relying on inference — worth doing by
    default on any project built inside a nested worktree, not just after hitting the error once.
30. **Automated screenshot tools do not trigger scroll-based reveal animations (GSAP ScrollTrigger,
    IntersectionObserver-driven fades, etc.) the way a real visitor's scroll does.** A full-page automated
    screenshot can render every below-the-fold section as invisible (`opacity: 0`) even though the exact
    same content displays correctly the instant a real user scrolls to it — because the screenshot tool
    resizes/captures without firing the real scroll events those animations key off. Don't diagnose a
    section as broken from a full-page capture alone: scroll to it first (`scrollIntoView` or
    `window.scrollTo`, then a real wait, not just a resize) and screenshot the viewport at that scroll
    position instead.
    **The same scroll-vs-mount distinction cuts both ways — it's not only a verification-tooling
    gotcha, it's a real design question.** A page meant to be scanned at a glance rather than read as a
    scroll narrative (an operator dashboard, a stats page) should trigger its entrance animations on
    mount, not on scroll-into-view — a real visitor who never scrolls otherwise sees stale zeroes on
    every below-the-fold metric, indistinguishable from a bug. Match the trigger to how the page is
    actually consumed: scroll-narrative pages (a marketing page's sequential sections) get
    scroll-triggered reveals; glance-and-scan utility pages get immediate ones.
31. **A background dev-server or CLI process (a `next dev` server, a `stripe listen` forwarder, an
    ngrok tunnel) does not die when the worktree or session that launched it is torn down.** It keeps
    running and keeps its port bound, orphaned. The next dev server startup then silently binds to a
    fallback port instead (`3001` when `3000` is taken) with no error, and a second `stripe listen`
    started against the same webhook target produces duplicate forwarding of every event. This is hard to
    spot with a process-name search: a compiled/forked server process's actual name and arguments often
    don't match the command that launched it (a `next-server` process doesn't show up under a `pgrep -f
    "next dev"` search). After removing a worktree or ending a dev session, check what's actually bound to
    the expected port (`ss -ltnp` / `lsof -i :PORT`) and kill by PID rather than assuming teardown handled
    it — especially before diagnosing "the dev server is behaving strangely" as an application bug.
32. **Content-fabrication risk needs a second screening pass at the deploy gate, not only during
    copywriting.** The Content Dependencies tiering (above) governs what gets *written*, but a build that
    uses a real business's real identifying details (name, address, phone) alongside any embellished or
    fabricated content (testimonials, reviews) is a materially different risk once it's reachable at a
    public URL than while it sits in local dev or a private preview. Before the first production deploy,
    ask explicitly — don't assume the answer carries over from the scaffolding questions: is this an
    authorized live site for the real business named in it, or a demo/portfolio build that happens to use
    real reference details? And does the deploy's credential mode (sandbox vs. real payment/messaging
    keys) actually match that answer? A build that was fine to develop against can still be the wrong
    thing to put a real public URL on.
33. **A test-mode credential borrowed from an unrelated account to unblock local QA carries that
    account's identity into any user-facing surface that displays it.** A borrowed Stripe test key, for
    example, makes Stripe's hosted Checkout page show the *other* account's registered business name to
    anyone who reaches payment — not the business this build is actually for. Harmless for a one-off local
    or sandboxed QA pass with that understood, but it must never be carried further than that pass without
    saying so out loud: not into a shared preview link, not into anything a stakeholder or real visitor
    might see, and not silently left in place as if it were this project's own credential.
34. **A marketing site with no traditional multi-page structure still needs a real navigation
    header — don't let "single-page, anchor-scroll design" become an excuse to ship with none.** A real
    build shipped Phase 1 with zero site header/nav at all — no way to jump to Services, no persistent
    way back to the booking CTA from partway down the page — and it went unnoticed through the whole
    build, the visual design pass, and the final whole-branch review. It was only caught by the
    stakeholder's own observation after looking at the live site ("I have noticed no menu"), not by any
    build-time check. The Visual Design Direction process locks typography/color/motion/spatial
    composition, but nothing in it explicitly asks "can a visitor get to every section, and back to the
    primary CTA, without scrolling by hand the whole way?" — add that question to Phase 1's own
    acceptance criteria, not just to general good taste, so a missing header is a build-time gap, not a
    post-launch surprise.
35. **A self-built recurring-availability schedule is not the same problem as a one-off closure, and
    solving the first doesn't solve the second.** A real build shipped a working weekly schedule (which
    days are open, what hours) but it was only ever set via a one-time seed script — no admin UI to
    change it, discovered when asked "how does the business owner change their hours?" Adding an
    admin-editable weekly schedule looked like the complete fix, until the very next question — "what if
    the store is closed the 15th-17th for a one-off event?" — showed it wasn't: a recurring Sunday-Saturday
    pattern has no slot for "closed this specific Thursday, open every other Thursday." These are two
    separate features (a weekly-recurring rule set, and a table of one-off exception dates that overrides
    the recurring rule for that exact date), not one feature with an edge case. If a self-built calendar
    is warranted at all (see the Locked Tech Decisions booking/scheduling entry above), scope both from
    the start — a business owner will hit the need for a holiday closure long before anyone thinks to
    ask whether the admin panel supports it.
36. **A color's contrast guarantee is scoped to the role it was checked for — reusing the same token in
    a stricter role (border/decorative → actual text) silently carries forward a check that was never
    made for that use.** A blueprint-palette secondary color, verified fine for border strokes and SVG
    linework (the 3:1 non-text bar those uses need), was later reused as real text in three separate
    places — a proof-section label, a numbered step marker, an FAQ toggle icon — at 6.16:1 against its
    background: comfortably above 3:1, short of the 7:1 AAA bar text actually requires. Nothing skipped
    Reliability Pattern #12's contrast computation; the computation had simply never been re-run against
    the *new* role's bar. Recompute contrast every time a color token is repurposed into a role with a
    stricter requirement than the one it was last checked against, not only once at initial
    palette-lock.
37. **A function passed as a prop from a Server Component into a Client Component typechecks and lints
    clean, then fails at request time.** React's Server Components serialization boundary rejects
    function props outright ("Functions cannot be passed directly to Client Components") — this is
    invisible to TypeScript (the prop's function type is valid on both sides) and to ESLint's React
    rules, and only surfaces as a runtime 500 the first time the component actually renders in a
    browser. This is the loud counterpart to Reliability Pattern #13's silent `undefined`: same
    boundary, opposite failure mode (crash vs. silent wrong value). Any value that must cross from a
    server component into a client component needs to be shaped into serializable data before it
    crosses — an enum/string discriminant, a plain config object of numbers/strings/booleans — never a
    closure, no matter how simple.
38. **A second authentication factor with no rate limit on its own verification endpoint is a delay,
    not a barrier.** Building TOTP or one-time-backup-code checking is only half a real second factor —
    unlimited verification attempts make a 6-digit code, or a fixed batch of recovery codes,
    brute-forceable given enough attempts and time, however long the codes themselves are. Rate-limit
    the verification endpoint itself (not only the initial password step), and share one limit across
    every step of a login flow that guards the same account — an attacker doesn't care which specific
    step they're hammering.
39. **Enrollment or rotation for a credential meant to contain a compromised session must never be
    reachable from inside that same session.** A settings page that can view or regenerate a 2FA
    secret, or issue a fresh batch of backup codes, lets a compromised admin session re-arm the exact
    mechanism meant to limit what a compromised session can do — defeating the reason the second factor
    exists. Generate and rotate these out-of-band instead: a local script or CLI command that needs
    access the running app itself doesn't grant, never a web route the app serves to itself.
40. **A tagged-template SQL client parameterizes every `${}` expression, including one written inside a
    quoted string literal in the query source.** `` sql`... interval '${n} minutes'` `` does not
    interpolate `n` into the string the way template literals normally would — the driver treats
    `${n}` as a bind parameter regardless of the quote characters around it in the source text,
    producing broken or silently wrong SQL. Build the value with the database's own string/interval
    operators instead (Postgres: `(${n} || ' minutes')::interval`) with any tagged-template SQL driver
    (Neon's serverless driver, postgres.js, and similar) — never literal interpolation inside a quoted
    fragment.
41. **Placeholder content standing in for something that normally requires real-world verification (a
    testimonial, a case study, a client quote) should be an unmistakably bracketed token, never an
    invented-but-plausible value.** `[Placeholder name]` / `[Placeholder business]` cannot be mistaken
    for real; a plausible-sounding invented name can — and if it ships before being swapped for the real
    thing, a visitor has no way to tell it apart from genuine social proof. This is stricter than
    Reliability Pattern #32's deploy-gate fabrication screening: #32 asks whether fabricated content is
    a problem before deploy; this is a rule for what any not-yet-real content must look like the whole
    time it sits in the codebase, so an accidental early deploy fails obviously instead of convincingly.

---

## Cross-Cutting Requirements (all phases)

- **Security:** HTTPS, secrets in environment variables, input validation on every form,
  rate-limiting/bot-protection on public routes.
- **Privacy/legal:** Privacy Policy + Terms of Service before collecting any personal or payment data.
  State the actual retention period from scaffolding question 11 (not a placeholder), and how a user
  requests deletion — honor within a defined window (e.g. 30 days).
- **Consent/disclosure documents:** `[from scaffolding question 10 — e.g. liability waiver, medical
  consent, financial disclosure, age verification. Omit this bullet only if the answer was genuinely
  "no additional documents needed."]`
- **Accessibility:** WCAG 2.1 AAA as the testable target (7:1 normal text, 4.5:1 large text) — not
  "reasonable" or "sufficient" contrast, and a stricter bar than the common AA default (4.5:1/3:1).
  Verify the actual chosen type/color pairing against it, especially body copy at smaller sizes — a
  palette that only clears AA needs to be deliberately darkened/lightened to clear AAA, not assumed
  close enough. Keyboard-navigable, alt text on all images, captions on video.
- **SEO:** meta titles/descriptions and OG tags per page, sitemap.xml and robots.txt, structured data
  appropriate to the business type (Organization/LocalBusiness/Product/Service schema). If content
  marketing (a blog, resource library) is planned for SEO purposes, it only works if posts target
  specific keywords and link back to the core conversion action — not just "publish content regularly."
  Source structured-data fields from the same live/admin-editable content the page already renders,
  never a separately-maintained copy — it will drift. The exception is any field carrying
  fabrication/legal risk (a credential name, a certification) per the Content Dependencies tiering
  above: pin that specific field to a fixed, confirmed-real string even while the rest of the schema
  stays dynamic.
- **Failure & edge-case handling:** define what happens on a failed/declined payment, a booking
  conflict, a bounced transactional email, and a third-party API (payment, calendar, chat) being down —
  each needs a defined fallback, not a silent failure or dead end.
- **Testing:** unit tests on core business logic (checkout, booking, or whatever the core conversion
  mechanism is), an integration test for any webhook handler, and one end-to-end test covering the
  full core-conversion flow before Phase 1 is marked done. See Reliability Patterns #16-19 below for
  hard-won specifics on actually building this against a Next.js App Router + Postgres stack.
- **Mobile-first:** every feature fully usable on a phone, not just responsive-looking. Verify at an
  actual tablet width too, not just phone and desktop — see Reliability Pattern #22.

**Out of scope unless requested later:** `[explicitly list what NOT to build yet, so an AI coding tool
doesn't sprawl beyond the current phase]`.
