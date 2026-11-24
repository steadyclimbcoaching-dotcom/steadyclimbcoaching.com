# Personal Trainer Website — Build Prompt

> **Resolved:** the trainer's real name is **Richard Parkes** (domain: richardparkes.com). Every
> `[Trainer Name]` placeholder token in the codebase has been replaced with the real name — this note
> stays here as the record of when/why, not as an open item anymore.
>
> **Rebrand (2026-10-11):** richardparkes.com was unavailable, so the practice is branded
> **Steady Climb Coaching** (short name "Steady Climb"), with Richard as Founder & Head Coach. The name
> lives in one place, `src/lib/brand.ts`; Richard stays named personally in the bio, photos, email
> sign-off and JSON-LD founder.

**Role:** Act as a senior full-stack developer and UI/UX expert specializing in high-conversion,
personal-brand fitness platforms.

**Project:** Build a personal trainer website in phased milestones — Phase 1 (marketing site +
booking), Phase 2 (payments), Phase 3 (client portal + engagement features). Confirm each phase works
before starting the next; do not attempt all phases in one pass.

**Core goal:** Convert visitors into paying clients by showcasing expertise, building trust through
social proof, and making booking and payment effortless — while selling on emotion (fear, frustration,
success), not just features.

---

## Locked Tech Decisions

Do not present alternatives — build with these:

- Framework: Next.js (App Router)
- Styling: Tailwind CSS
- Animation: GSAP + ScrollTrigger — `transform`/`opacity` only, never layout-triggering properties, to
  protect CLS. Originally scoped to three moments (hero entrance, stat counters, client-story tear-sheet
  reveal); extended to a consistent scroll-reveal across every section (`components/Reveal.tsx`, a
  shared wrapper) so the page reads as one deliberate motion language instead of two animated islands in
  an otherwise static page. Every GSAP entrance — including the original three — checks
  `prefers-reduced-motion` in JS, not just the CSS-level fallback in globals.css (a real gap fixed in
  Hero.tsx/StatCounter.tsx while extending this).
- Database: PostgreSQL (Prisma or Drizzle)
- Auth: NextAuth / Auth.js (Phase 3 only)
- Calendar: **self-built** (Postgres `availability_rules` + `bookings` tables, not Calendly — see
  Booking below). Availability rules are the trainer's recurring weekly hours in `TRAINER_TIMEZONE`,
  converted to UTC instants at read time; a partial unique index on `bookings.scheduled_start` (active
  only while a booking is `pending_payment`/`confirmed`) is the actual double-booking guard, enforced by
  Postgres, not just app logic.
- Payments: Stripe Checkout, one-time payment only (no raw card fields — keep PCI scope minimal).
  Monthly Membership (subscription + free trial) was considered and removed — 1-on-1 sessions only, no
  Billing Portal needed since there's no subscription to self-manage.
- Email: Resend (primary) with SendGrid configured as a real fallback — send failures must actually
  fall through to SendGrid, not just at setup time (see Reliability Patterns below). The questionnaire
  and booking-confirmation emails are the only thing that tells a client their booking worked; a silent
  single-provider failure here means a client thinks they're booked and never shows up informed.
- Chatbot: any LLM API behind a serverless route
- Hosting: Vercel (preview deployment per PR = staging; production = main branch. Each phase gate is
  confirmed against a Vercel preview URL before merging to production, not against local dev only)
- DNS/domain: Cloudflare, pointed at Vercel
- Bot/spam protection: Cloudflare Turnstile on every form that writes to the DB or triggers an email
- Video calls: **Zoom or Google Meet, client's choice at booking time.** Zoom uses Server-to-Server
  OAuth (no per-booking login — authenticates as the trainer's own Zoom account via a Marketplace app).
  Google Meet requires a one-time OAuth consent from the trainer (`/admin` → Connect Google Calendar,
  stores a refresh token in the DB) since Meet links are created through the trainer's own Calendar.
  Neither has real credentials configured yet — both degrade to "not offered" until
  `ZOOM_ACCOUNT_ID`/`ZOOM_CLIENT_ID`/`ZOOM_CLIENT_SECRET` or `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`
  are set. **In-person is also offered as a fallback** so a training_session booking is never a dead end
  while neither video provider is configured — this reverses the original "remote-only" v1 scoping (see
  Out of Scope); flag this to the trainer as a decision worth revisiting once real video credentials
  exist, rather than something asked for outright.
- Analytics: **Vercel Web Analytics** (privacy-friendly, zero extra consent banner needed alongside
  Turnstile). Track these conversion events explicitly: booking started, booking completed,
  questionnaire submitted, checkout started, checkout completed, chatbot email captured.

---

## Content Dependencies (blocking — cannot be fabricated by an AI coding tool)

The following must be supplied by the trainer before Phase 1 can ship to production; they are content
prerequisites, not implementation details:
- Real photography/video of the trainer (hero, bio, "Day in the Life" vlog).
- At least 3 documented client transformation stories with signed consent to publish. **Confirmed: no
  before/after photo pairs exist or ever will** — the trainer has never collected before/after photos
  from clients, a real business constraint, not a temporary content gap. Each story needs one real
  client photo (not a pair) plus a real written before/after narrative — see Visual Design Direction's
  signature-moment redesign below.
- At least 3 video or written testimonials, curated to span Fear/Frustration/Success (see Messaging).
- Trainer bio copy (their own turning point, why they coach) — **resolved**, real copy now live in
  Bio.tsx.
- Trainer certifications — **resolved** (expanded 2026-10-09). Confirmed: ISSA Certified Personal
  Trainer, ISSA Strength and Conditioning Coach, ISSA Nutrition Coach, ISSA Exercise Therapy, ISSA
  Corrective Exercise Specialist, and CPR certified (issuing body not stated — don't name one). Single
  source: `src/lib/credentials.ts`. Originally only ISSA Certified Personal Trainer was confirmed;
  now live in Bio.tsx (competitor research on alexengelsfitness.com is what surfaced this as a gap
  worth closing). Unlike testimonial content, credentials must never be invented — a false
  professional-credential claim is a materially more serious risk than marketing copy; this one is
  real because Richard supplied it himself.
- Real outcome statistics used in headline/stat-callout copy (e.g. "85% of clients hit their goal in 8
  weeks" is placeholder example copy — replace with a real, evidenceable number before launch; unverified
  results claims are a truth-in-advertising exposure once live).
- Signed liability waiver / PAR-Q (Physical Activity Readiness Questionnaire) text, reviewed by the
  trainer's insurer or legal counsel — see Cross-Cutting Requirements.

Development may proceed against clearly-labeled placeholder content (e.g. `[PLACEHOLDER — real photo
pending]` alt text, obviously-fake stat values) but nothing placeholder may reach production.

---

## Brand Identity

The trainer **is** the brand — not a studio, not a franchise.

**Archetype:** Hero (primary) / Caregiver (secondary).
- Hero shows up in headlines, stats, and CTAs — bold claims, discipline, transformation, action-
  oriented verbs ("Start," "Commit," "Transform").
- Caregiver shows up in the questionnaire, confirmation emails, and portal messaging — first-person,
  supportive tone, never clinical or gamified. This keeps a Hero-toned site from reading as bootcamp
  bravado.

**Guide, not Hero — read this before writing any copy.** "Hero" here names the trainer's *personality*
(bold, decisive, action-oriented tone) — it is not license to write copy where the trainer is the one
who struggles and triumphs. Per Donald Miller's StoryBrand framework: **the visitor is always the hero
of the story; the trainer is only ever the Guide.** "Be who you were meant to be." works precisely
because it's a command *to the visitor* — it casts them as the one about to act, not the trainer as the
one who already did. The trainer earns Guide status through empathy (the Frustration
copy below — proof of understanding what past failed attempts actually felt like) and authority (real
stats, real testimonials — proof they can actually deliver). If any headline drafted from this doc
reads like it's about the trainer's own journey rather than the client's, it's drifted out of the Guide
role.

**Verify this, don't just aim for it.** Before finalizing any headline or CTA: whose sentence is this —
the client's or the trainer's? "We've transformed thousands of lives" fails; "Be who you were meant to
be." passes.

**Color theory:**
- Base: near-black `#0A0A0A` — premium, high-contrast backdrop that makes photography/video pop and
  reads as serious rather than playful.
- Primary accent: Neon Orange `#FF5722` — used ONLY for the single most important action per screen
  (primary CTA, active nav state, key stat callouts). Do not spread it across decorative elements or it
  loses its signal value. **CTA button text: near-black, not white.** Verified with real WCAG contrast
  math (not eyeballed): white text on this orange is 3.16:1, failing AA for normal-size button text —
  white is the color most implementers would reach for by default on a colored button, so this needs to
  be explicit. Near-black text on the same orange is 6.64:1, a comfortable margin.
- Secondary (data-only) accent: Electric Blue `#00F0FF` — reserved for the client portal's progress
  charts/graphs only, so functional data is visually distinct from marketing CTAs. Never use it on a
  button.
- Neutrals: a warm gray scale, not the qualitative description alone — verified against the near-black
  base before locking in, same discipline as the CTA text color above:
  - Primary body text: `#C4BCB2` — 10.54:1, excellent margin.
  - Mid-tone (secondary UI text): `#A89F94` — 7.59:1.
  - Muted/caption text: `#8A8177` — 5.17:1, still a comfortable margin above AA's 4.5:1.
  - Borders: any of the above at reduced opacity is fine — border contrast follows WCAG's more lenient
    non-text 3:1 guideline, not the text thresholds above.

**Typography:** superseded by the Visual Design Direction section below — do not use Inter or
Montserrat.

**Personal-brand content requirements (non-negotiable):**
- Every page written in the trainer's first-person voice ("I," not "our trainers" or "our team").
- Real photography/video of the trainer, not stock fitness imagery — hero, bio section, and
  transformation stories all feature the actual person.
- A dedicated bio/story section: who they are, why they coach, their own turning point. The section now
  also carries real, ship-ready training-philosophy copy (the Milo of Croton progressive-overload
  parable, `components/Bio.tsx`) — a public-domain story, not a business-specific claim, so it doesn't
  need the same real-input gate as the turning-point paragraph beside it, which is still pending.
- Wordmark/logotype should be the trainer's name or a personal tagline, not a generic gym-style icon or
  invented studio name.
- Testimonials name the trainer specifically, not "the team" or "the program."
- "Day in the Life" vlog (Phase 1 bonus content) is brand-identity content, not filler.

---

## Messaging & Emotional Positioning

**Framework: Problem → Agitate → Solve**, built on three emotional levers — Fear, Frustration, and
Success — not just feature/benefit copy. Underneath that, Donald Miller's PEACE structure (Problem,
Empathy, Answer, Change, End Result) is what produces the actual sound bites — short, sayable lines,
not paragraphs.

**The one problem being owned:** "Every program you've tried was built for someone else's body, not
yours." Not three separate complaints — one problem, elaborated by specific facets on the page.

**Empathy sound bite (its own explicit line, not just a tone):** "I know what it feels like to be lost
and stuck, putting in real effort with nothing to show for it. That's why you won't be figuring this out
alone — we're in it together, every step, until you get where you're going." This is the line that earns
Guide status — say it plainly, don't just imply it across longer copy. "We're in it together" is
team/companionship language, not solo-Guide language, but it still passes the Guide-not-Hero test below
because the destination stays singular and the client's own ("where YOU'RE going") — the trainer travels
alongside, without sharing the goal itself.

- **Fear** — the consequence of staying stuck with the owned problem above: another year on a program
  that isn't built for them, energy/confidence quietly declining, running out of time to be the
  parent/partner/person they want to be. Frame as *cost of staying the same*, not health-scare tactics.
- **Frustration** — facets of the one owned problem above: gym memberships they stopped using, generic
  programs that ignored their body/limits, apps with no real accountability, money and time already
  sunk with nothing to show for it.
- **Success** — identity, not just physique: who they *become*, not just what they look like.
  Confidence, energy, being proud to show up — the transformation is the person; the body is evidence
  of it.

**Where this plugs into the page:**

| Section | Emotional job |
|---|---|
| Hero headline | Success/identity ("Be who you were meant to be.") — jargon-free, sayable out loud. The closing Pricing CTA carries the same message in a longer form ("Become the person you were always meant to be.") — deliberately varied wording, not a literal repeat, at two different points on the page. |
| Pain Point block (right after hero, before Trust content) | Frustration, named in 2nd person, framed around feeling lost and stuck — "Lost in a program built for someone else's body, not yours? Doing everything right and still feel stuck? Tired of doing it alone, just hoping it's working?" (the first bullet now states the one-owned-problem thesis directly) — 3 bullets elaborating one problem, not three unrelated ones, then the empathy sound bite ("we're in it together" — team/companionship framing, still Guide-not-Hero since the destination stays the client's own) as the bridge, followed by the authority half of Guide status ("I've helped people find their way out of exactly that") — deliberately unquantified, real ship-ready copy rather than a placeholder pending a client-count number that isn't actually needed |
| ROI Calculator | Reframe "cost" as *cost of inaction* (Fear), not just spend-vs-investment math |
| Client-story tear-sheet | State the frustration/struggle *before*, and the identity-level change *after*, in the written narrative next to one real photo — not a before/after photo pair (none exist), and not just physical stats |
| Testimonial set | Curate so the set collectively hits all three — at least one fear-led, one frustration-led, one success-led story |
| CTAs | Identity language ("Become the strongest version of you") over generic ("Sign up now") |

**A Simple Plan, visibly near the primary CTA:** "1. Get your free strategy call. 2. Get your custom
plan. 3. Start training." Three steps, no more — reduces the "what am I actually signing up for"
hesitation before someone books. ("Get," not "Book" — the discovery-call flow (Booking section above)
emails a shortlist of open times to choose from rather than confirming instantly on-site, so "book"
overstated what one click actually does.)

**Guardrail:** fear and urgency copy stays honest — no health-scare tactics, no fabricated scarcity —
same no-dark-patterns discipline as the rest of this doc (e.g. availability-before-payment in Phase 2).

---

## Visual Design Direction

### Design reasoning (why this direction, not another)

Five directions were scanned, generic → distinctive, before locking this one:
1. Dark-mode fitness SaaS template (neon gradient on black, Inter/Poppins, glowing cards, stock
   photos) — **rejected**, this is the AI-generated default for "fitness site," zero brand specificity.
2. Nike-style bright athletic marketing (diagonal red/orange cutouts, condensed sans) — **rejected**,
   built for a company, wrong scale for a solo 1-on-1 trainer.
3. Editorial/magazine (torn tear-sheet, serif+display pairing, asymmetric bleed) — **selected as the
   structural base**; reads as one person's feature story, not a product.
4. Industrial/utilitarian (concrete, chalk, blueprint crop marks, muted steel/rust) — **cherry-picked
   for materiality only**; too cold alone for the Caregiver half of the archetype.
5. Quiet luxury / light "wellness atelier" (cream base, forest/espresso ink, huge whitespace) —
   genuinely the most distinctive option, but undercuts the Fear/Frustration urgency the messaging
   strategy depends on. **Not chosen** — logged here as the deliberate alternative direction if this
   brand ever repositions toward a calmer, higher-price boutique service. Don't drift back to a generic
   dark-gradient default instead.

Final direction = #3's structure/typography + #4's materiality, explicitly avoiding #1 and #2's
clichés.

**Tone: Raw Editorial** — brutalist structural bones fused with magazine-editorial photography and
storytelling. Not polished-corporate, not toy-like, not another dark-mode SaaS template. Think a print
sports-feature spread rendered as a living interface: raw grain, bold cropped photography, oversized
type that bleeds off-grid — married to a warm, refined serif for the human, Caregiver-toned moments
(bio, testimonials, questionnaire, portal messaging). The type pairing IS the Hero/Caregiver duality,
made visible.

**Typography (locked):**
- Display — **Unbounded** (Google Fonts): bold geometric weight, used ONLY for Hero-archetype moments —
  hero headline, section titles, oversized stat callouts, CTA labels, nav wordmark.
- Body/Caregiver — **Fraunces** (Google Fonts, text/soft optical size, use its italic): body copy, bio
  section, testimonials, questionnaire, portal messaging, form labels. Warm and unmistakably not a UI
  font — this is the Caregiver voice made typographic.
- Only these two families. No third "safe" UI font — Fraunces carries small-size copy too.

**Color & atmosphere (extends the palette already locked in Brand Identity):**
- Subtle chalk-dust/concrete grain texture across dark sections (not generic film grain) — ties the
  texture to actual gym materiality; flat solid black reads cheap.
- Photography graded slightly desaturated and high-contrast, not full color, not duotone — shot-for-a-
  magazine-feature look, not stock-library look.
- Electric Blue additionally used (sparingly) as thin blueprint-style crop marks/structural lines around
  photography, reinforcing precision — still never on a button; Neon Orange stays the only actionable
  color.

**Spatial composition:**
- Asymmetric hero: oversized display headline overlaps/bleeds outside its container against a
  diagonally-cropped photo of the trainer — not centered, not boxed.
- Stat callouts ("85% of clients hit their goal in 8 weeks") sit oversized and off-axis, like a magazine
  pull-quote, not centered in a card.
- Deliberate rhythm shift: generous negative space in Caregiver sections (bio, testimonials) vs.
  controlled density in Hero sections (stats, pain points) — loose/tight mirrors the archetype switch.

**Motion (GSAP + ScrollTrigger, per the locked stack):**
- Use only the free GSAP core + ScrollTrigger. The word-by-word headline stagger must be built with a
  manual DOM split (wrap words in spans at build/render time) rather than the SplitText plugin, which
  sits behind the paid Club GreenSock tier and was never budgeted for.
- One orchestrated hero load: staggered word-by-word headline reveal → photo reveal → CTA reveal. Not
  scattered micro-interactions.
- Stat numbers count up like a scoreboard on scroll-into-view.
- **Redesigned, not a before/after slider**: no before/after photo pairs exist or ever will (see
  Content Dependencies) — a literal drag-reveal or split-image slider was never buildable against real
  content. Each client story is one real photo (not a pair) in a torn magazine tear-sheet/contact-sheet
  crop. The before → after arc lives in the written narrative next to the photo, not in the image
  itself. (The diagonal "THE TRANSFORMATION" stamp that used to sit on the crop was removed at the
  user's request — the torn-editorial treatment and scoreboard stat counter carry the signature look on
  their own now.)

**Differentiation — the one unforgettable thing:** the client-story tear-sheet with scoreboard-style
stat counters bleeding across it. That combination — editorial grit + scoreboard proof — is the site's
signature moment and should not be diluted by reusing the same treatment elsewhere. (This was
originally conceived as a before/after slider; redesigned around one real photo per story once it was
confirmed no before/after photo pairs would ever exist — the tear-sheet/stamp/scoreboard language is
what makes it memorable, not the photo comparison specifically.)

**Constraints:** Next.js/Tailwind/GSAP stack (as locked above), Lighthouse ≥ 90 mobile, WCAG-reasonable
contrast even with grain/texture — verify contrast specifically for Fraunces at body-copy weight, since
serif text fails contrast checks faster than sans at small sizes.

**Build process:** prototype the aesthetic layer in plain HTML/CSS first (grain texture, type pairing,
asymmetric hero, tear-sheet slider) before porting into Next.js/Tailwind components — the visual design
lives at the CSS layer and framework conversion is mechanical, not creative. Verify every section
against the actual rendered output (screenshot or browser) before marking it done — not against what
the code should theoretically produce.

---

## Phase 1 — Marketing Site + Booking (MVP)

**Hero**
- Poster-image-first hero (video optional: muted, autoplay, lazy-loaded, <2MB, static fallback) — must
  not regress Lighthouse performance.
- Benefit-driven, identity-forward headline + single primary CTA in Neon Orange: "Book Your Free
  Strategy Call."
- GSAP staggered entrance (headline words → photo → CTA), per Visual Design Direction; no CLS
  regression.

**Pain Point block**
- Sits directly under the hero, before any trust content. Names the visitor's frustrations in 2nd
  person, then bridges into the solution (see Messaging framework above).

**Booking**
- Self-built booking widget (`components/Booking.tsx`): Free Strategy Call (15 min, `discovery_call`)
  and Build Session (60 min, `training_session`) — client picks Zoom, Google Meet, or in-person at
  booking time (see Locked Tech Decisions). Monthly Membership was considered and removed as an
  offering; 1-on-1 sessions only. "Build Session," not the generic "1-on-1 Training Session" — a
  naming-scorecard pick (memory/copywriting_reference_docs.md) that ties directly into the
  one-owned-problem thesis ("built around your body, not a generic program"); the free call keeps its
  plain functional name on purpose, since a distinctive name adds friction at the low-commitment top of
  funnel where clarity matters more than brand equity. The two session types have deliberately different
  flows:
  - **Build Session:** full on-site picker — a month-grid calendar (not a flat list of the
    next N days; days without availability are visibly greyed out in their correct place in the month,
    not just omitted) plus a time-slot list (`api/availability`), then straight to Stripe Checkout
    (`api/booking`) once a slot + video preference are chosen.
  - **Free Strategy Call:** no on-site time picker at all — low-commitment enough that a request form
    (name + email + how they'd like to meet) is a better fit than making a lead navigate a full
    calendar. `api/booking/request-call` emails a curated shortlist of open times (up to 8, spread
    across days rather than 8 consecutive slots on one day) as one-click confirm links, signed and
    tamper-proof (`lib/callRequestToken.ts` — stateless HMAC, no DB row until they actually click) and
    time-limited (72h). Clicking a link lands on `/confirm-call`, which re-validates the slot is still
    open before writing anything — the click itself doesn't silently consume the slot (a mail client's
    link-preview scanner pre-fetching the URL must not book a phantom appointment), a real "Confirm this
    time" button does (`api/booking/confirm-call`).
- On booking confirmation, email (via Resend/SendGrid) a pre-session questionnaire (goals, activity
  level, injuries/limitations, availability) plus the liability waiver/PAR-Q — Caregiver tone, one-line
  consent notice, Turnstile-protected, encrypted at rest, retained per the Cross-Cutting retention
  policy. First paid session cannot be confirmed until the waiver is signed.
- On booking confirmation, email (via Resend/SendGrid) a pre-session questionnaire (goals, activity
  level, injuries/limitations, availability) plus the liability waiver/PAR-Q — Caregiver tone, one-line
  consent notice, Turnstile-protected, encrypted at rest, retained per the Cross-Cutting retention
  policy. First paid session cannot be confirmed until the waiver is signed.

**Trust content**
- Client-story tear-sheet gallery, styled as the torn editorial tear-sheet with scoreboard stat
  counters (the site's signature interaction — see Visual Design Direction), one real photo per entry
  (not a before/after pair — none exist) with a short client story (documented consent required before
  publishing any client photo).
- Video testimonial carousel (text fallback if video isn't ready at launch), naming the trainer,
  curated across Fear/Frustration/Success beats.
- ROI calculator (client-side, no data capture), framed around cost of inaction.
- Trainer bio/story section (see Brand Identity above).

**Acceptance criteria:** Lighthouse performance ≥ 90 mobile, booking flow completable end-to-end on a
phone, GSAP animations don't hurt CLS, brand voice is first-person throughout.

---

## Phase 2 — Payments

One-time payment for a 1-on-1 session only. Monthly Membership (subscription billing + card-on-file
free trial + Billing Portal) was considered and removed as an offering — no subscription lifecycle to
support here.

- **A single 1-on-1 session must have its availability confirmed before payment, not after.** Paying
  first and hoping a time slot exists afterward is backwards. `api/booking` reserves the slot (inserts a
  `pending_payment` booking row — the partial unique index is what actually prevents someone else taking
  it in the meantime) BEFORE Stripe Checkout is ever created; the booking only becomes `confirmed` once
  the Stripe webhook confirms payment. A checkout that's abandoned or expires (Stripe's own 30-minute
  `expires_at`, backed up by the `cleanup-checkouts` cron every 15 min) cascades to expire the booking
  and free the slot back up — see Reliability Patterns.
- The custom Stripe Checkout route (`one_time_session`) stays as a manual/fallback path — e.g. the
  trainer sends a payment link to someone who booked by phone — not something the UI calls directly.
- Stripe webhook → triggers confirmation email with session details.

---

## Phase 3 — Client Portal + Engagement Features

- Authenticated dashboard: upcoming sessions, assigned workout PDFs/videos, weight/workout logging
  (charted in Electric Blue), direct messaging with the trainer.
- Live class calendar with capacity indicators for group sessions.
- AI chatbot lead magnet: asks primary goal (weight loss / muscle gain / performance) → emails a free
  3-day workout PDF for an email address (Turnstile-protected, same consent pipeline as the
  questionnaire). The three PDFs are pre-written by the trainer, one per goal — not generated live by
  the LLM — to avoid distributing unreviewed AI-generated fitness advice and to keep the flow cheap and
  reliable. The chatbot's job is routing (which of 3 static assets to send), not generation. Each PDF
  includes a visible fitness-disclaimer/consult-a-doctor notice (see Liability, Cross-Cutting
  Requirements).
- Recipe blog section (SEO-oriented, static MDX or lightweight CMS), in the trainer's voice.

---

## Admin Dashboard (trainer-facing)

Needed starting in Phase 1, not deferred to Phase 3 — the questionnaire responses and chatbot email
captures have nowhere to be seen otherwise. Stripe already has its own dashboard for payments — don't
rebuild that. Since the booking calendar itself is self-built (not Calendly), admin also owns availability
management and video-integration status, not just read-only viewers:

- **Phase 1:** a questionnaire response viewer, linked to its booking (goals, activity level,
  injuries/limitations per client) — Caregiver-toned internal view, this is the trainer's actual prep
  material before a session.
- **Phase 1:** upcoming-bookings list (`/admin`) and weekly-availability/blocked-dates management
  (`/admin/availability`) — since there's no third-party calendar dashboard to defer to anymore.
- **Phase 1:** Zoom/Google Meet connection status, with a one-click "Connect Google Calendar" OAuth
  flow — the trainer needs to see at a glance whether video links will actually get created.
- **Phase 1:** funnel KPIs from the locked Vercel Web Analytics events — visitor → booking started →
  booking completed conversion rate, so the trainer (or whoever iterates on the site later) can tell if
  a copy/design change actually moved the number, not just guess.
- **Phase 3:** chatbot lead list — captured email, selected goal, which of the 3 static PDFs was sent —
  since that data lives only in this app, not in any third-party tool.
- **Phase 3:** a revenue summary pulled from Stripe's API for a quick glance, linking out to the full
  Stripe Dashboard for anything beyond a summary — not a parallel reimplementation of it.

Gate this behind its own admin auth, separate from the Phase 3 client-portal login — the trainer and a
client are different kinds of users and should never share a login surface.

**Admin redesign + KPI expansion (2026-10-09)**: the admin moved to a shadcn/ui shell modelled on the
AdminCN template (collapsible sidebar, breadcrumb header, KPI cards with vs-previous-period deltas,
charts, filterable/paginated tables). This is a deliberate departure from the earlier "admin uses the
public site's locked tokens" rule, at the user's request: the admin now has its own four theme presets —
Default / Nature / Minimal / Business (the template's Default / Nature / Modern Minimal / Corporate
palettes) × Light / Dark / System — chosen from the palette icon in the header and stored per device in
cookies. All theme tokens are scoped to `[data-admin-theme]` (`src/app/admin-theme.css`), so the public
site is untouched; a bridge maps the old site token names (`text-text-primary`, `.admin-card`, `.input`)
onto the active theme. Every text/surface pair was contrast-checked per theme × mode by computation;
template values that failed AA had only their oklch lightness nudged (listed in the CSS header).
- **Pages:** `/admin` (overview), `/admin/bookings`, `/admin/clients`, `/admin/questionnaires`, plus
  the existing availability/content pages restyled.
- **KPIs** (`src/lib/adminMetrics.ts`, pure rules in `adminMetricsMath.ts`, both tested): revenue
  (sum of what Stripe actually charged), paid sessions, strategy calls, call → paid-client conversion
  (cohort of first-time callers, matched on lower-cased email), unique visitors, visitor → booking
  rate, checkout abandonment, cancelled/expired rate, booking funnel, traffic sources, schedule
  utilization (booked ÷ open hours, next 7/14 days) + next open slots + average lead time, busiest-times
  heatmap, session-prep checklist (upcoming paid sessions missing a questionnaire or waiver), and on
  `/admin/clients` repeat-client rate, sessions per client and lifetime revenue.
- **Tracking changes:** `checkout_sessions.amount_cents`/`currency` are set by the Stripe webhook from
  `amount_total` (revenue no longer depends on today's price); "Booked" in the funnel is counted from
  the bookings table, since only the free-call flow ever fired a `booking_completed` event; the
  `visitor` event now carries the referring hostname (never the full URL) and UTM tags; and
  `checkout_started` fires right before the redirect to Stripe.

**Content management (added after Phase 1)**: `/admin/content` — originally a generic, schema-driven
editor over a fixed `site_sections` table (one row per section, keyed by name). Rebuilt 2026-09-04 on a
generic block-instance model instead: a `page_blocks` table (`lib/db/schema.ts`) plus a block registry
(`lib/blockRegistry.ts`) mapping each block type to its component, default content, and field schema —
the homepage renders as an ordered list of block instances (`app/page.tsx`) rather than one fixed row
per named section. This adds real content-composition freedom (reorder, hide, add, or remove a block
instance) without a code deploy, gated by a two-role split: **client** (the day-to-day admin login) can
edit content/visibility/reorder; **agency** (a second, separate login) can additionally add/remove block
instances and switch a block's layout variant — enforced at both the UI and the API layer
(`app/api/admin/blocks/**`), not just hidden in the UI. `pricing_config` is the one remaining config that
stays in the old `site_sections` table (`lib/adminSectionSchemas.ts`, narrowed to just this one key) since
it isn't page content. Full design rationale in
`docs/superpowers/specs/2026-09-03-canvas-block-builder-design.md`; saves are validated server-side
against a real per-block zod schema generated from the same field schema the editor UI renders from
(including "exactly N items" constraints like Hero's 3 plan steps as real enforced limits, not just label
text); the editor also has a "Reset to default" action and an unsaved-changes navigation guard.

---

## Reliability Patterns (hard-won — verified against real incidents in sibling projects)

- **No fire-and-forget side effects.** The questionnaire email, booking confirmation, and Stripe
  webhook handling must all use Next.js's `after()` (not a bare un-awaited `Promise`) — on Vercel,
  the execution context can be frozen the instant a response returns, silently killing an in-flight
  email/webhook call that looked like it was sent.
- **Email fallback must actually trigger on failure** — see the Resend/SendGrid entry above. A
  fallback that only gets chosen once at config time, and never re-attempted on an actual send
  failure, isn't a fallback.
- **Bot-filter the Vercel Web Analytics conversion events server-side** before they're counted — a
  pageviews/events table polluted by bot traffic is very hard to clean up retroactively once it's
  already recorded.
- **Stripe webhook idempotency needs two layers:** dedupe on Stripe's event ID (store processed event
  IDs) AND guard the actual checkout-session status update with a `WHERE status != 'completed'`
  -style condition, so a retried webhook delivery is a no-op, not a double-charge or duplicate
  confirmation email.
- **Abandoned-checkout cleanup (the one-time-session fallback path) must re-verify against Stripe
  directly** before treating a pending session as abandoned/expired — a locally-stored status flag can
  be stale if a webhook was delayed or lost; never silently discard what might be a real completed
  payment.
- If Phase 3's admin/client auth ends up using a credentials provider with a bcrypt-hashed password in
  `.env`, escape every `$` in the hash — `.env` loaders commonly do `$VAR`-style expansion and will
  silently corrupt an unescaped hash.
- **If any env var (Turnstile, Resend, Stripe keys) is populated via `vercel env pull`, inspect the raw
  file for a literal `\n` suffix** on each value before trusting it — confirmed on a sibling project to
  silently break Turnstile and other integrations pulled the same way.
- **Never eyeball WCAG contrast — compute it before locking any color in.** Already done for the Neon
  Orange CTA text color above (white fails at 3.16:1, near-black passes at 6.64:1) — apply the same
  real sRGB/relative-luminance math to every other text/background pairing that gets added later
  (portal charts in Electric Blue, any new UI color), not just the ones that look risky. A sibling
  project shipped a 2.05:1 contrast failure on its hero headline's most prominent word before anyone
  actually ran the numbers instead of assuming.

---

## Cross-Cutting Requirements (all phases)

- **Security:** HTTPS, secrets in environment variables, input validation on every form, rate-limiting
  and Turnstile on public API routes.
- **Privacy/legal:** Privacy Policy + Terms of Service before collecting any health or payment data.
  Questionnaire and portal health data is retained for the duration of the client relationship plus 24
  months, then deleted; state this explicitly on the consent notice and honor deletion requests within
  30 days.
- **Liability:** a signed liability waiver / PAR-Q must be completed before a client's first session —
  gate booking confirmation on it the same way the questionnaire is triggered. The Phase 3 chatbot's
  free workout PDF must include a visible fitness-disclaimer/consult-a-doctor notice, since it's handed
  out with zero screening. Waiver text itself needs sign-off from the trainer's insurer or counsel —
  not something to draft speculatively in code.
- **Accessibility:** WCAG 2.1 AA — this is the testable target, not "reasonable" contrast. Verify
  Fraunces at body-copy weight specifically against the dark base; keyboard-navigable; alt text on all
  images; captions on video testimonials.
- **Mobile-first:** every feature fully usable on a phone, not just responsive-looking.
- **SEO:** meta titles/descriptions and OG tags per page, `sitemap.xml` and `robots.txt`, structured
  data (Person + Service schema) on the homepage. The recipe blog's SEO purpose is only real if posts
  target specific long-tail keywords and internally link back to the booking CTA — not just "publish
  content."
- **Failure & edge-case handling:** Stripe webhook handling must be idempotent with retry on failure;
  a failed/declined payment shows a clear retry path, not a dead end; double-booking prevention is a
  Postgres partial unique index on `bookings.scheduled_start` (`api/booking`'s pre-check is a UX
  nicety, the DB constraint is the actual guard — never trust a race-prone app-level check alone); a
  video meeting (Zoom/Meet) that fails to create must never fail the booking itself — log it and let the
  trainer send a manual link, the client is still genuinely booked; a bounced questionnaire or
  confirmation email should alert the trainer, not fail silently; if the chatbot's LLM API is down,
  degrade to a static "email me directly" fallback rather than a broken chat widget.
- **Testing:** unit tests on booking/payment business logic, an integration test for the Stripe webhook
  handler (including a simulated failure/retry), and one end-to-end test (Playwright) covering the full
  booking → questionnaire → confirmation-email flow before Phase 1 is marked done.

**Out of scope unless requested later:** custom video CDN, native mobile app, multi-trainer/multi-tenant
support. (Google Calendar sync and in-person session delivery were both originally listed here but are
now in scope — Google Meet integration requires Calendar sync to create the meeting, and in-person is
offered as a booking fallback while Zoom/Google Meet credentials aren't configured yet; see Locked Tech
Decisions.)

---

## Open Items (gap analysis, 2026-09-03 — must close before real launch)

Verified against actual code, `.env.local`, and `vercel env ls production` — not just re-reading this
spec. Grouped by severity; re-run this check before flipping the domain live.

### Blocking — content (marked `PLACEHOLDER` in code)
- [ ] Privacy Policy (`src/app/privacy-policy/page.tsx`) — full draft written 2026-10-11 from what the code
      actually collects; needs counsel review. Operator (Richard Parkes, sole proprietor) and contact email
      (info@steadyclimbcoaching.com) confirmed; governing law New York; effective October 11, 2026. No mailing address
      for now (optional field, omitted while empty) live in `src/lib/legal.ts` and render highlighted until filled in. The policy promises
      health data is deleted 24 months after the relationship ends — no automated deletion exists yet.
- [ ] Terms of Service (`src/app/terms-of-service/page.tsx`) — full draft written 2026-10-11; needs counsel
      review. Cancellation window confirmed as 24 hours (`src/lib/legal.ts`).
- [ ] Liability waiver / PAR-Q — still no dedicated waiver. Interim (2026-10-11): the questionnaire checkbox
      (`src/components/questionnaire/QuestionnaireForm.tsx`) links to the Terms' health-screening and
      assumption-of-risk sections. A real waiver needs insurer/counsel sign-off.
- [ ] Session pricing (`src/lib/pricingConfigShared.ts`) — `$150` is marked `PLACEHOLDER`, not a
      confirmed real price.
- [ ] Social media links (`src/components/Footer.tsx`) — Instagram/Facebook/TikTok/YouTube all still
      `href: "#"`; real handles not supplied yet. Icons with a `"#"` href are hidden from the footer
      (2026-10-09), so each one appears on its own once its real URL is filled in.
- [ ] Testimonial quotes (`src/lib/sectionDefaults.ts`) — realistic names chosen (Ari Feldman, Nina
      Kowalski, Jake Sullivan), but the quotes themselves are still written copy, not real client
      testimonials.
- [ ] Client-story consent (Gallery block: Ben Rosen, Katarzyna Wolski, Tyler Brooks) — the on-page
      "real client story pending signed consent to publish" suffix was removed 2026-10-09 because it
      read as "these aren't real" to visitors; this item is now the only record that signed consent
      to publish each name and story is still outstanding.
- [ ] Hero/Bio/Gallery photos (`src/lib/stockPhotos.ts`) — still stock images unless overridden via
      admin upload; no confirmation real photography has been uploaded in production yet.

### Blocking — infrastructure (confirmed absent from both local `.env.local` and production)
- [ ] `RESEND_API_KEY`/`RESEND_FROM_EMAIL` and `SENDGRID_API_KEY`/`SENDGRID_FROM_EMAIL` — entirely
      missing in both environments. Booking confirmations and questionnaire notifications will fail
      outright until real keys are added (the fallback code itself is correct — see `lib/email.ts` —
      this is purely a missing-credentials gap).
- [ ] `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` and `ZOOM_ACCOUNT_ID`/`ZOOM_CLIENT_ID`/
      `ZOOM_CLIENT_SECRET` — empty in both environments. Video-call creation degrades to the
      in-person/manual-link fallback by design, but no real Zoom/Meet link will generate until these
      are configured.
- [ ] Stripe keys are still test-mode only (`sk_test_…`/`pk_test_…`) — swap to live-mode keys before
      accepting real payments.
- [ ] Domain not yet purchased: plan is `steadyclimbcoaching.com` (main) + `steadyclimb.coach` (redirect),
      both available as of 2026-10-11. On hold until a USPTO trademark check on "Steady Climb". Production
      is still on the `*.vercel.app` subdomain; after purchase, set `NEXT_PUBLIC_SITE_URL`, add the domains
      to the Vercel project, and set the sender address (`RESEND_FROM_EMAIL`) on the new domain.
- [ ] **Cloudflare Turnstile has no real bot protection in production.** Confirmed via
      `vercel env pull --environment=production`: `NEXT_PUBLIC_TURNSTILE_SITE_KEY` is still Cloudflare's
      documented "always pass" test key (`1x00000000000000000000AA`), same as local dev — never swapped
      for a real widget. `TURNSTILE_SECRET_KEY` is masked but almost certainly the matching test secret,
      since no real Turnstile widget was ever provisioned in the Cloudflare dashboard this session. Every
      Turnstile-gated form (questionnaire, booking, call-request) is currently open to bots/spam despite
      the integration code itself being correct. Fix: create a real widget in the Cloudflare dashboard
      scoped to the live domain, then `vercel env add NEXT_PUBLIC_TURNSTILE_SITE_KEY production --type
      config` and `vercel env add TURNSTILE_SECRET_KEY production` with the real values, then redeploy.

### Spec-vs-code gaps — required by this doc's Cross-Cutting Requirements, not yet built
- [x] **No tests exist at all** — closed 2026-09-03. Vitest unit tests (`src/lib/*.test.ts`: timezone
      DST correctness, bot filter, pricing defaults, the new per-section zod validator) + integration
      tests against a dedicated `richardparkes_test` Postgres database (`src/lib/availability.test.ts`,
      `src/app/api/booking/route.test.ts` — proves the DB-level partial unique index, not just the
      app-level pre-check, is what actually stops a double-booking — and
      `src/app/api/webhooks/stripe/route.test.ts`, covering a real signed webhook event, the two-layer
      idempotency replay, and a simulated video-meeting-creation failure) + one Playwright e2e test
      (`e2e/discovery-call-booking.spec.ts`) covering the free discovery-call flow through a real
      browser against a real production build, including the real Resend→SendGrid email fallback (via a
      local fake SendGrid stand-in, `e2e/fakeSendgrid.ts`). Run via `npm run test` / `npm run test:e2e`.
      The paid training-session flow's webhook path is covered by the integration test above rather
      than driving Stripe's own hosted checkout page in Playwright (deliberate scope call, confirmed
      with the user — keeps the e2e suite fast and non-flaky).
- [x] **No structured data** — closed 2026-09-03. Person + Service JSON-LD added to the homepage
      (`src/app/page.tsx`), sourced from the same admin-editable bio/pricing content the page renders —
      never a separately-hardcoded copy, so it can't drift out of sync. The credential name is fixed to
      Richard's confirmed certifications (now `src/lib/credentials.ts`) rather than pulled
      from free-text copy, per the Content Dependencies fabrication rule.
- [x] **Email double-failure has no trainer-visible alert** — closed 2026-09-03. New `notification_failures`
      table + `lib/notificationFailures.ts`, written to from all five confirmation-email call sites
      (`api/booking`, `api/booking/confirm-call`, `api/booking/request-call`, and both spots in
      `api/webhooks/stripe`) whenever the Resend→SendGrid fallback both fail. Surfaces as a red banner at
      the top of `/admin` — deliberately DB-based, not another email alert, since alerting over the same
      pipeline that's already failing wouldn't help (Reliability Pattern #2). Covered by a real test
      (`src/app/api/webhooks/stripe/route.test.ts`) proving a double-failure actually writes the row.

### Blocking — deploy order for the 2026-10-09 admin redesign
- [ ] **Push the schema to production BEFORE deploying the redesign** (Reliability Pattern #21):
      `checkout_sessions` gained `amount_cents`, `currency` and an index on `completed_at`. Without
      the push, the Stripe webhook's update and every `/admin` load will fail on the missing columns.
      Also `bookings.follow_up_sent_at` (post-call follow-up job, below) — the new cron route fails
      every 15 min without it — and the questionnaire builder's `questionnaire_responses.custom_answers`
      + `root_response_id` columns and new `client_notes` table (questionnaire submissions fail without
      them). Run `drizzle-kit push` against production's own `DATABASE_URL`, then
      deploy.
- [ ] Revenue before this change has no recorded amount — the dashboard counts those payments but
      flags them as "not counted (no amount recorded)". Backfill from Stripe only if historical
      revenue matters; there were few or no live payments yet (Stripe is still test-mode).
- [ ] Privacy Policy should mention the referring-site/UTM capture on page views once it gets its real
      legal review (see Blocking — content above).

### Ad pixels (added 2026-10-09) — built, waiting on IDs
- [ ] Enter whichever IDs exist in `/admin/settings` → Marketing pixels (agency login). Saved IDs are
      read at runtime via `/api/marketing-config` (60s CDN cache), so no redeploy is needed. The
      `NEXT_PUBLIC_*` env vars in `.env.example` still work as a fallback; a value saved in Settings
      overrides its env var. Each platform is off until it has an ID. Secrets (Stripe, email, Zoom,
      Turnstile…) deliberately stay in Vercel env vars — Settings only shows their status.
- [ ] Inside GTM, add the Google Ads conversion / GA4 tags and trigger them on the dataLayer events
      `begin_checkout`, `generate_lead`, `purchase` (value/currency/transaction_id included).
- [ ] X conversions: the base pixel only records page visits. Create conversion events in X Ads Manager
      as URL rules on `/booking-confirmed` (paid session) and `/confirm-call` (free call).
- [ ] Privacy Policy must describe these ad cookies, the opt-in banner and "Cookie settings" when it
      gets its real legal review.
- Consent model chosen by the user: opt-in. Nothing third-party loads until Accept
  (`components/MarketingConsent.tsx`), never on `/admin`, and withdrawing reloads the page so loaded
  scripts are gone. Conversions forwarded: checkout started → InitiateCheckout, free call confirmed →
  Lead, paid session → Purchase with the Stripe-verified amount (`/booking-confirmed` asks Stripe that
  the checkout is actually paid before firing). Covered by `e2e/marketing-consent.spec.ts`.

### Content to carry into production (2026-10-09)
- [ ] Production's Bio block still has the old single-certification text — the page reads the
      admin-edited copy from the database, not the code default. After deploying, update it in
      `/admin/content` → Bio → Certifications (one per line, as in `src/lib/credentials.ts`). The
      structured data updates on deploy by itself.
- Site header added (`components/SiteHeader.tsx`): wordmark, Results / Reviews / About links (each
  shown only while its block is visible), Free Strategy Call CTA, phone menu, active-section highlight.

### Free strategy call → first session (added 2026-10-09)
- The free-call confirmation email now includes the pre-session questionnaire link (linked to the
  call's booking; the dashboard's prep checklist also matches it by email for later paid sessions).
- New cron `GET /api/cron/call-follow-ups` (every 15 min, `vercel.ts`): about 2 hours after a free call
  ends, emails "book your first session" (deep link `/#book-session`, plus the questionnaire link if
  not yet submitted) — once per call, only if the client hasn't booked a paid session, never for calls
  more than 3 days old. Claim-before-send, so overlapping runs can't double-send; a failed send shows on
  the admin dashboard instead of retrying. Covered by `src/app/api/cron/call-follow-ups/route.test.ts`.
- Questionnaire access no longer depends on email: the free-call confirmation page and the paid
  `/booking-confirmed` page both show a "Fill out your questionnaire" step (pre-filled; on the paid page
  it reads "already in" once submitted), and the admin dashboard's Session prep card has a "Copy
  questionnaire link" button per client still missing it, so Richard can text/email it himself.
- [ ] Richard to approve the follow-up email wording (`callFollowUpEmailHtml` in `lib/bookingEmails.ts`).
- Both depend on the email provider (Blocking — infrastructure above): until `RESEND_API_KEY` /
  `SENDGRID_API_KEY` are set, neither email is delivered.

### Questionnaire builder, client edits, trainer notes (added 2026-10-09)
- Role split (user decision, 2026-10-09): Richard's client login can use everything EXCEPT Settings
  and the site builder (Content: homepage blocks + pricing). Anything he can't use is hidden, not just
  blocked, to avoid confusion and support calls; developer wording (env var names) is shown only to
  the agency login.
- Questions are editable by both roles at `/admin/questionnaires/edit` (stored in `site_sections` key
  `questionnaire_config`; rules in `lib/questionnaireConfig.ts`). The four built-in questions keep their
  columns (reword/reorder; injuries + availability can be hidden; goals + activity level always
  required). Custom questions (short/long/multiple choice, max 20) save to `custom_answers` with a
  snapshot of the wording asked. Name, email, waiver and consent stay fixed in code (legal sign-off).
- Clients edit via a signed 90-day link (`lib/questionnaireToken.ts`, own derived key + purpose field,
  so call-booking links can't be replayed). Edits add a new version (`root_response_id`), never
  overwrite; email can't be changed. The link is shown after submitting and copyable in admin.
- Private trainer notes (`client_notes`, both roles) on the new client page `/admin/clients/[email]`
  (bookings, latest questionnaire + version history, notes). Notes may hold health details — same
  retention rule as questionnaire data.
- Fixed a long-standing Tailwind clash: the site color was registered as `base`, so `text-base`
  compiled to a color, not 16px. Renamed the utility to `canvas` (`bg-canvas`); the `--color-base`
  CSS variable is unchanged.

### Admin two-step sign-in (added 2026-10-11)

Both admin logins need a 6-digit authenticator code after the password (`src/lib/totp.ts`,
`src/lib/adminMfa.ts`, `src/app/api/admin/login/*`). Enrollments and failure counters live in
`integration_settings` (`mfa:<role>`, `login_fail:*`) — no schema change.

- [ ] **On deploy:** every existing admin session stops working (session tokens are now signed as `mfa1`),
      and each login is taken through authenticator setup on its next sign-in. Tell Richard first; his
      checklist has the steps.
- Lockout: 5 wrong passwords/codes per IP, or 10 wrong codes per login from anywhere, blocks for 15 min.
- Richard lost his phone and backup codes → agency resets him in Settings → Two-step sign-in.
- **Agency lost its authenticator and backup codes** → delete its enrollment directly in the production
  database (Neon console SQL editor, or `psql` with the production `DATABASE_URL`):
  `DELETE FROM integration_settings WHERE key = 'mfa:agency';` — the next agency sign-in runs setup again.
  A lockout clears itself after 15 min, or now with `DELETE FROM integration_settings WHERE key LIKE 'login_fail:%';`.
- Rotating `ADMIN_SESSION_SECRET` also invalidates both enrollments (their keys derive from it): both
  logins go back through setup.

### Verify, not confirmed broken
- [ ] `TRAINER_NOTIFICATION_EMAIL` in production is a masked secret — confirm in the Vercel dashboard
      that it's a real address, not the local `.env.local`'s literal `trainer@example.com` placeholder.
- [x] **Contrast re-check (Reliability Pattern #12) against colors introduced via the admin CMS** —
      closed 2026-09-04. Computed actual WCAG ratios (not eyeballed) for every new text/background pairing
      introduced since the original pass: `text-red-400` (`#f87171`, new — not part of the original locked
      token set) on plain base (7.16:1), on the notification-failure banner's 10%-tinted background
      (6.43:1), and on its 4%-tinted section heading background (6.91:1); `--color-accent-data` (`#00f0ff`,
      an existing locked token repurposed for admin KPI numbers) measured against its actual live
      composited background via `getComputedStyle` (13.52:1). All comfortably pass AA (4.5:1 normal text,
      3:1 large text) — no failures found.

---

## Lessons learned (fed back into `prompt-template.md`)

Concrete, reusable patterns from this specific build were generalized into the shared template rather
than kept here — see `prompt-template.md`'s Locked Tech Decisions (Zoom S2S OAuth vs. Google Meet
consent-OAuth; self-hosted-calendar build-vs-buy), Content Dependencies (tiered fabrication-risk
framework), Visual Design Direction (competitor check), Admin Dashboard (the admin-editable CMS content
layer, and generating its server-side save validation from the exact same schema the editor UI renders
from), Cross-Cutting Requirements' SEO bullet (source structured data from the same live content the
page renders, pin only the fabrication-risk fields), and Reliability Patterns #13-20 — the `"use
client"`-into-server-file bundler gotcha; a literal pre-launch deployment checklist; Cloudflare
Turnstile's test-key invisible-widget behavior *and* the separate risk of the test key silently
surviving into production (caught live on this project, weeks after "launch," only by diffing the
actual production site-key value); `next/server`'s `after()` throwing outside a real request context and
needing a mock for direct route-handler tests; a dedicated test database with per-file sequential runs
instead of per-test transactions; splitting e2e coverage away from a third party's hosted page (Stripe
Checkout) into a webhook integration test instead; faking an external provider via an env-configurable
base URL rather than mocking application code, and never hardcoding even "dev-only" secrets in a tracked
test config file; keeping `@types/node` aligned with the actual Node runtime version; #21, a real
production outage caught live on this project — a new table (`notification_failures`) shipped to
local dev and the local test database but never to production, so every `/admin` load 500'd
(`relation "notification_failures" does not exist`) until caught via `vercel`'s runtime-error tooling
and the schema was pushed to production's own `DATABASE_URL`; #22, a real tablet-width layout bug
caught live on this project — a client-transformation card's text collapsed to one word per line at
768-900px specifically (invisible at both the mobile-stacked and desktop-spacious views), traced to a
flex-row breakpoint activating before there was actually room for both its children; #23, a real
outage of a newly-added agency login caught live on this project — its password hash existed only in a
worktree's own gitignored `.env.local`/`.env.test`, never carried over to the main checkout when the
branch merged and the worktree was deleted, surfacing only when a human tried the actual feature; and
#24, the abandoned-checkout cleanup cron silently never running in production for the project's entire
lifetime — implemented as `POST` when Vercel Cron Jobs always send `GET`, caught only by noticing a
recurring 405 in `get_runtime_logs`, since a wrong-method cron handler produces no error, exception, or
alert anywhere. Also widened #4 (bcrypt hash `$`-escaping) after the same #23 incident's root cause
turned out to be an unescaped hash getting shell-mangled specifically by Playwright's multi-command
`webServer` invocation, not the app's own env loader. Consult those sections directly rather than
duplicating them here — this file stays the record of what actually happened on *this* project.
