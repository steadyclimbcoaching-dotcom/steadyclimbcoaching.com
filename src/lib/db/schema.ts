import {
  pgTable,
  bigserial,
  bigint,
  boolean,
  integer,
  text,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
  primaryKey,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// Pre-session questionnaire + liability waiver (Phase 1, prompt.md). The
// client's first paid session cannot be confirmed until waiverSignedAt is
// set — enforced at the booking-confirmation step, not just recorded here.
// Health data retained per Cross-Cutting Requirements: duration of the
// client relationship + 24 months, then deleted.
export const questionnaireResponses = pgTable(
  "questionnaire_responses",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    clientEmail: text("client_email").notNull(),
    clientName: text("client_name").notNull(),
    bookingId: bigint("booking_id", { mode: "number" }), // links back to the session it's for
    goals: text("goals").notNull(),
    activityLevel: text("activity_level").notNull(),
    injuriesLimitations: text("injuries_limitations"),
    availability: text("availability"),
    consentBasis: text("consent_basis").notNull(), // e.g. 'questionnaire_form_submission'
    waiverSignedAt: timestamp("waiver_signed_at", { withTimezone: true }),
    // Answers to agency-added questions (lib/questionnaireConfig.ts), each
    // with a snapshot of the question text as it was asked — editing or
    // deleting a question later never changes what an old answer meant.
    customAnswers: jsonb("custom_answers").$type<{ questionId: string; label: string; answer: string }[]>(),
    // Client edits never overwrite: each edit is a new row pointing at the
    // FIRST version (null on that first version itself). Latest row per
    // coalesce(root_response_id, id) is the current answer set.
    rootResponseId: bigint("root_response_id", { mode: "number" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    // Admin dashboard lists/filters by recency and by whether a booking is
    // linked — index what's actually queried (Reliability Patterns).
    index("idx_questionnaire_created_at").on(table.createdAt),
    index("idx_questionnaire_booking").on(table.bookingId),
    index("idx_questionnaire_root").on(table.rootResponseId),
  ],
);

// Richard's private notes about a client (admin only, both roles) — kept
// separate from the client's own questionnaire answers, which stay exactly
// as the client submitted them. Keyed by lower-cased email, the only client
// identity this app has. May contain health details: same retention rule
// as questionnaire_responses (Cross-Cutting Requirements).
export const clientNotes = pgTable(
  "client_notes",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    clientEmail: text("client_email").notNull(), // stored lower-cased
    body: text("body").notNull(),
    authorRole: text("author_role").notNull(), // 'client' (Richard) | 'agency'
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("idx_client_notes_email_created").on(table.clientEmail, table.createdAt)],
);

// Richard's own labels for clients ("VIP", "Mornings", "Online"), to
// filter the Clients list by. Keyed by lower-cased email like client_notes.
// One row per client per tag; the tag is stored as first typed, and the
// app keeps each tag's spelling consistent across clients.
export const clientTags = pgTable(
  "client_tags",
  {
    clientEmail: text("client_email").notNull(), // stored lower-cased
    tag: text("tag").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.clientEmail, table.tag] }),
    index("idx_client_tags_tag").on(table.tag),
  ],
);

// Website-only funnel analytics (Admin Dashboard, prompt.md) — visitor →
// booking started → booking completed → questionnaire submitted → checkout
// started/completed → chatbot email captured. Bot-filtered server-side
// before insertion (Reliability Patterns) — never trust a raw pageview.
export const funnelEvents = pgTable(
  "funnel_events",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    eventType: text("event_type").notNull(),
    sessionId: text("session_id").notNull(),
    metadata: jsonb("metadata"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idx_funnel_event_type_created").on(
      table.eventType,
      table.createdAt,
    ),
  ],
);

// Idempotency guard for webhook deliveries (Reliability Patterns: dedupe on
// the provider's own event ID, two-layer with any status-guarded update
// downstream). Used by the Stripe webhook.
export const processedWebhookEvents = pgTable("processed_webhook_events", {
  id: text("id").primaryKey(), // provider's own event id
  source: text("source").notNull(), // 'stripe'
  processedAt: timestamp("processed_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// Trainer's recurring weekly availability (self-built booking calendar,
// replaces Calendly). dayOfWeek/startMinutes/endMinutes are wall-clock in
// BOOKING_TIMEZONE (lib/bookingConfig.ts) — converted to concrete UTC
// instants at read time (lib/availability.ts), never stored pre-converted,
// so a DST transition doesn't require a data migration.
export const availabilityRules = pgTable(
  "availability_rules",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    dayOfWeek: integer("day_of_week").notNull(), // 0=Sunday .. 6=Saturday
    startMinutes: integer("start_minutes").notNull(), // minutes since midnight, local
    endMinutes: integer("end_minutes").notNull(),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("idx_availability_rules_day").on(table.dayOfWeek)],
);

// One-off time the trainer blocks out (vacation, holiday, an appointment) —
// checked against the "YYYY-MM-DD" calendar date in BOOKING_TIMEZONE. With
// no start/end it blocks the whole day; with both it blocks only that
// wall-clock range (minutes since midnight, local), so a date can hold
// several partial blocks.
export const blockedDates = pgTable(
  "blocked_dates",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    date: text("date").notNull(),
    startMinutes: integer("start_minutes"),
    endMinutes: integer("end_minutes"),
    reason: text("reason"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("idx_blocked_dates_date").on(table.date)],
);

// The booking itself — a specific client, a specific slot. Free
// (discovery_call) bookings go straight to 'confirmed'; paid
// (training_session) bookings start 'pending_payment' and only flip to
// 'confirmed' once the Stripe webhook confirms payment (see
// api/webhooks/stripe/route.ts) — this is what makes "availability
// confirmed before payment" actually safe: the slot is reserved the moment
// the row is inserted, not after payment.
//
// Double-booking is prevented at the database layer, not just in app code
// (Reliability Patterns — never trust a race-prone app-level check alone):
// uq_bookings_active_slot below is a PARTIAL unique index on scheduledStart
// that only applies while status is 'pending_payment' or 'confirmed', so a
// cancelled/expired booking correctly frees the slot for someone else.
export const bookings = pgTable(
  "bookings",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    sessionType: text("session_type").notNull(), // 'discovery_call' | 'training_session'
    scheduledStart: timestamp("scheduled_start", {
      withTimezone: true,
    }).notNull(),
    scheduledEnd: timestamp("scheduled_end", { withTimezone: true }).notNull(),
    clientName: text("client_name").notNull(),
    clientEmail: text("client_email").notNull(),
    status: text("status").notNull().default("pending_payment"), // 'pending_payment' | 'confirmed' | 'cancelled' | 'expired'
    // 'site' (booked by the client) | 'admin' (entered by Richard).
    source: text("source").notNull().default("site"),
    // Admin-entered bookings only: 'offsite' (paid outside the site — the
    // amount is a checkout_sessions row of kind 'offsite') | 'unpaid' | 'free'.
    manualPayment: text("manual_payment"),
    videoProvider: text("video_provider"), // 'zoom' | 'google_meet' | 'in_person' | null
    videoJoinUrl: text("video_join_url"),
    videoMeetingId: text("video_meeting_id"), // external id, needed to cancel/update the meeting later
    questionnaireSent: boolean("questionnaire_sent").notNull().default(false),
    // Free strategy calls only: when the post-call "book your first session"
    // email went out (api/cron/call-follow-ups). Set BEFORE sending, so
    // overlapping cron runs can never email the same person twice.
    followUpSentAt: timestamp("follow_up_sent_at", { withTimezone: true }),
    // When it was cancelled (admin Cancel). Null for bookings cancelled
    // before this column existed.
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("uq_bookings_active_slot")
      .on(table.scheduledStart)
      .where(sql`${table.status} in ('pending_payment', 'confirmed')`),
    index("idx_bookings_status_created").on(table.status, table.createdAt),
  ],
);

// One row per Stripe Checkout Session created (Phase 2, prompt.md) — the
// second half of two-layer idempotency for the Stripe webhook: the event-id
// dedup above stops a *retried delivery*, this status-guarded row stops a
// *replayed/duplicate completion* of the same checkout from being applied
// twice, and is also what abandoned-checkout cleanup re-verifies against
// Stripe before ever deleting/expiring anything (Reliability Patterns —
// never trust a locally-stored status flag alone).
export const checkoutSessions = pgTable(
  "checkout_sessions",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    stripeCheckoutSessionId: text("stripe_checkout_session_id")
      .notNull()
      .unique(),
    clientEmail: text("client_email").notNull(),
    // 'one_time_session' (Stripe) | 'offsite' (cash, Venmo etc. that Richard
    // recorded in the admin: never touches Stripe, id is "offsite_<uuid>").
    kind: text("kind").notNull(),
    status: text("status").notNull().default("pending"), // 'pending' | 'completed' | 'expired'
    stripeCustomerId: text("stripe_customer_id"),
    bookingId: bigint("booking_id", { mode: "number" }), // the slot this checkout is paying for
    // What Stripe actually charged (amount_total, smallest currency unit),
    // set by the webhook on completion. Revenue KPIs sum this rather than
    // multiplying by today's price, which goes wrong the moment the price
    // changes. Null for checkouts completed before this column existed.
    amountCents: integer("amount_cents"),
    currency: text("currency"),
    // Set when Richard refunds from the admin (cancelling a paid session).
    // Revenue KPIs subtract refundedCents, so a refunded session isn't income.
    refundedCents: integer("refunded_cents"),
    refundedAt: timestamp("refunded_at", { withTimezone: true }),
    stripeRefundId: text("stripe_refund_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (table) => [
    index("idx_checkout_sessions_completed").on(table.completedAt),
    index("idx_checkout_sessions_status_created").on(
      table.status,
      table.createdAt,
    ),
    index("idx_checkout_sessions_booking").on(table.bookingId),
  ],
);

// Admin-configurable homepage sections — one JSON blob per section rather
// than one column per field, since the sections have completely different
// shapes (Hero: headline+CTA; Testimonials: an array of quote/name/beat)
// and jsonb avoids a schema migration every time a section's fields change
// (same reasoning as funnelEvents.metadata above). lib/sectionContent.ts
// falls back to each component's hardcoded default when no row exists yet,
// so this table is additive — no backfill needed for the site to keep
// working exactly as it does today.
export const siteSections = pgTable("site_sections", {
  key: text("key").primaryKey(), // 'hero' | 'pain_point' | 'gallery' | 'testimonials' | 'roi_calculator' | 'bio' | 'booking' | 'pricing' | 'pricing_config'
  content: jsonb("content").notNull(),
  visible: boolean("visible").notNull().default(true),
  sortOrder: integer("sort_order").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// Generic block-instance model for the homepage (canvas-block-builder
// design doc) — replaces one-row-per-fixed-key site_sections rows for
// actual page content. `blockType` (not unique, unlike site_sections.key)
// is what allows multiple instances of the same block type to exist.
// pricing_config is NOT a block and stays in site_sections untouched.
export const pageBlocks = pgTable(
  "page_blocks",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    blockType: text("block_type").notNull(),
    variant: text("variant"),
    content: jsonb("content").notNull(),
    visible: boolean("visible").notNull().default(true),
    sortOrder: integer("sort_order").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("idx_page_blocks_sort_order").on(table.sortOrder)],
);

// Trainer-visible record of a notification that failed to send even after
// the Resend->SendGrid fallback (lib/email.ts) — a double-failure previously
// only reached a console.error, with nothing surfacing it to Richard.
// Deliberately DB-based rather than another email/SMS alert: if the
// notification pipeline itself is down, alerting over the same pipeline
// would fail the same way (Reliability Patterns — no single point of
// failure for something a core flow depends on to notify a user).
export const notificationFailures = pgTable(
  "notification_failures",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    context: text("context").notNull(), // e.g. 'booking_confirmation', 'call_request_shortlist'
    recipientEmail: text("recipient_email").notNull(),
    errorMessage: text("error_message").notNull(),
    bookingId: bigint("booking_id", { mode: "number" }),
    acknowledgedAt: timestamp("acknowledged_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idx_notification_failures_unacked").on(table.acknowledgedAt, table.createdAt),
  ],
);

// Single-row-per-key settings store for integrations that need a token
// persisted outside env vars (Google Meet's OAuth refresh token — obtained
// via a one-time admin consent flow, not something that can live in a
// static env var). Zoom does NOT need this — Server-to-Server OAuth
// re-derives a short-lived access token from env vars on every use.
export const integrationSettings = pgTable("integration_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
