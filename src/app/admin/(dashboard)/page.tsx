import Link from "next/link";
import { db } from "@/lib/db";
import { questionnaireResponses, funnelEvents, bookings, notificationFailures } from "@/lib/db/schema";
import { and, desc, gte, inArray, isNull, sql } from "drizzle-orm";
import AcknowledgeFailureButton from "@/components/admin/AcknowledgeFailureButton";
import { isGoogleMeetConfigured, isGoogleOAuthClientConfigured } from "@/lib/video/googleMeet";
import { isZoomConfigured } from "@/lib/video/zoom";
import { BOOKING_TIMEZONE } from "@/lib/bookingConfig";
import { getCurrentAdminRole } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

const QUESTIONNAIRE_PAGE_SIZE = 25;
const BOOKINGS_PAGE_SIZE = 25;

async function getRecentQuestionnaires() {
  // Bounded list — no unbounded findMany (Reliability Patterns).
  return db
    .select()
    .from(questionnaireResponses)
    .orderBy(desc(questionnaireResponses.createdAt))
    .limit(QUESTIONNAIRE_PAGE_SIZE);
}

async function getUpcomingBookings() {
  return db
    .select()
    .from(bookings)
    .where(
      and(
        gte(bookings.scheduledStart, new Date()),
        inArray(bookings.status, ["pending_payment", "confirmed"]),
      ),
    )
    .orderBy(bookings.scheduledStart)
    .limit(BOOKINGS_PAGE_SIZE);
}

async function getUnacknowledgedNotificationFailures() {
  return db
    .select()
    .from(notificationFailures)
    .where(isNull(notificationFailures.acknowledgedAt))
    .orderBy(desc(notificationFailures.createdAt))
    .limit(25);
}

async function getFunnelCounts() {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // last 30 days
  const rows = await db
    .select({
      eventType: funnelEvents.eventType,
      count: sql<number>`count(*)`.mapWith(Number),
    })
    .from(funnelEvents)
    .where(gte(funnelEvents.createdAt, since))
    .groupBy(funnelEvents.eventType);

  const counts = Object.fromEntries(rows.map((r) => [r.eventType, r.count]));
  return {
    visitor: counts.visitor ?? 0,
    booking_started: counts.booking_started ?? 0,
    booking_completed: counts.booking_completed ?? 0,
    questionnaire_submitted: counts.questionnaire_submitted ?? 0,
  };
}

function pct(numerator: number, denominator: number): string {
  if (denominator === 0) return "—";
  return `${((numerator / denominator) * 100).toFixed(1)}%`;
}

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ google?: string }>;
}) {
  const [
    questionnaires,
    funnel,
    upcomingBookings,
    googleConnected,
    googleClientConfigured,
    failedNotifications,
    role,
  ] = await Promise.all([
    getRecentQuestionnaires(),
    getFunnelCounts(),
    getUpcomingBookings(),
    isGoogleMeetConfigured(),
    Promise.resolve(isGoogleOAuthClientConfigured()),
    getUnacknowledgedNotificationFailures(),
    getCurrentAdminRole(),
  ]);
  const zoomConfigured = isZoomConfigured();
  const { google: googleParam } = await searchParams;

  return (
    <div className="mx-auto max-w-5xl px-6 py-16">
      <h1 className="font-display text-3xl font-extrabold text-text-primary">
        Admin
      </h1>

      {googleParam === "connected" && (
        <p className="admin-card mt-4 border-accent/40 bg-accent/10 p-3 font-body text-sm text-text-primary">
          Google Calendar connected — Google Meet links will now be created automatically.
        </p>
      )}
      {googleParam === "error" && (
        <p className="admin-card mt-4 border-red-400/40 bg-red-400/10 p-3 font-body text-sm text-red-400">
          Google Calendar connection failed — check server logs and try again.
        </p>
      )}

      {/* A booking/questionnaire confirmation that failed to send even after
          the Resend->SendGrid fallback — this is the only place a client
          who thinks they're booked but never got the email would surface,
          so it goes first, above everything else. */}
      {failedNotifications.length > 0 && (
        <section className="admin-card mt-8 border-red-400/40 bg-red-400/[0.04] p-5">
          <h2 className="font-display text-lg font-bold text-red-400">
            {failedNotifications.length} notification{failedNotifications.length === 1 ? "" : "s"} failed
            to send
          </h2>
          <div className="mt-3 flex flex-col divide-y divide-red-400/20">
            {failedNotifications.map((f) => (
              <div key={f.id} className="flex items-start justify-between gap-4 py-3">
                <div>
                  <p className="font-body text-sm text-text-primary">
                    {f.context} — <span className="text-text-secondary">{f.recipientEmail}</span>
                  </p>
                  <p className="mt-1 font-body text-xs text-text-muted">{f.errorMessage}</p>
                  <p className="mt-1 font-body text-xs text-text-muted">
                    {f.createdAt.toLocaleString()}
                    {f.bookingId ? ` · booking #${f.bookingId}` : ""}
                  </p>
                </div>
                <AcknowledgeFailureButton id={f.id} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Homepage content — text/visibility/order for every marketing
          section, plus pricing/session config. Agency-only: content
          editing is a structural/design surface reserved for the agency
          role, not the client's day-to-day admin. */}
      {role === "agency" && (
        <section className="admin-card mt-12 flex items-center justify-between p-5">
          <h2 className="font-display text-xl font-bold text-text-primary">
            Homepage content
          </h2>
          <Link href="/admin/content" className="admin-btn-secondary px-4 py-2 font-body text-sm">
            Manage content →
          </Link>
        </section>
      )}

      {/* Booking calendar management — availability rules + video
          integrations (self-built calendar, replaces Calendly). */}
      <section className="admin-card mt-6 p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-text-primary">
            Booking calendar
          </h2>
          <Link href="/admin/availability" className="admin-btn-secondary px-4 py-2 font-body text-sm">
            Manage availability →
          </Link>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="border border-text-muted/15 p-4">
            <p className="font-display text-sm font-bold text-text-primary">Zoom</p>
            <p className="mt-1 font-body text-sm break-words text-text-muted">
              {zoomConfigured
                ? "Connected via Server-to-Server OAuth."
                : "Not configured — set ZOOM_ACCOUNT_ID/ZOOM_CLIENT_ID/ZOOM_CLIENT_SECRET."}
            </p>
          </div>
          <div className="border border-text-muted/15 p-4">
            <p className="font-display text-sm font-bold text-text-primary">Google Meet</p>
            <p className="mt-1 font-body text-sm break-words text-text-muted">
              {googleConnected
                ? "Connected."
                : googleClientConfigured
                  ? "OAuth client configured but not connected yet."
                  : "Not configured — set GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET."}
            </p>
            {googleClientConfigured && (
              <a
                href="/api/admin/google/connect"
                className="mt-2 inline-block font-body text-sm text-accent underline underline-offset-4"
              >
                {googleConnected ? "Reconnect" : "Connect"} Google Calendar →
              </a>
            )}
          </div>
        </div>
      </section>

      {/* Upcoming bookings — the trainer's actual schedule. */}
      <section className="admin-card mt-6 p-5">
        <h2 className="font-display text-xl font-bold text-text-primary">
          Upcoming bookings
        </h2>
        {upcomingBookings.length === BOOKINGS_PAGE_SIZE && (
          <p className="mt-1 font-body text-xs text-text-muted">
            Showing the most recent {BOOKINGS_PAGE_SIZE} — there may be more.
          </p>
        )}
        <div className="mt-3 flex flex-col divide-y divide-text-muted/10">
          {upcomingBookings.length === 0 && (
            <p className="py-6 font-body text-text-muted">No upcoming bookings.</p>
          )}
          {upcomingBookings.map((b) => (
            <div key={b.id} className="flex items-center justify-between py-4">
              <div>
                <p className="font-body text-text-primary">
                  {b.clientName}{" "}
                  <span className="font-body text-sm text-text-muted">{b.clientEmail}</span>
                </p>
                <p className="font-body text-sm text-text-secondary">
                  {b.sessionType === "training_session" ? "Training Session" : "Strategy Call"} —{" "}
                  {b.scheduledStart.toLocaleString("en-US", {
                    timeZone: BOOKING_TIMEZONE,
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1.5">
                <StatusBadge status={b.status} />
                {b.videoJoinUrl && (
                  <a
                    href={b.videoJoinUrl}
                    className="font-body text-xs text-accent underline underline-offset-4"
                  >
                    Join link
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Funnel KPIs — website-only visibility no third-party tool has
          (Admin Dashboard, prompt.md): visitor → booking started → booking
          completed → questionnaire submitted, last 30 days. */}
      <section className="admin-card mt-6 p-5">
        <h2 className="font-display text-xl font-bold text-text-primary">
          Funnel — last 30 days
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Stat label="Visitors" value={funnel.visitor} />
          <Stat
            label="Booking started"
            value={funnel.booking_started}
            sub={pct(funnel.booking_started, funnel.visitor)}
          />
          <Stat
            label="Booking completed"
            value={funnel.booking_completed}
            sub={pct(funnel.booking_completed, funnel.booking_started)}
          />
          <Stat
            label="Questionnaire submitted"
            value={funnel.questionnaire_submitted}
            sub={pct(
              funnel.questionnaire_submitted,
              funnel.booking_completed,
            )}
          />
        </div>
      </section>

      {/* Questionnaire responses — this is the trainer's actual prep
          material before a session; nothing else surfaces this data. */}
      <section className="admin-card mt-6 p-5">
        <h2 className="font-display text-xl font-bold text-text-primary">
          Recent questionnaire submissions
        </h2>
        {questionnaires.length === QUESTIONNAIRE_PAGE_SIZE && (
          <p className="mt-1 font-body text-xs text-text-muted">
            Showing the most recent {QUESTIONNAIRE_PAGE_SIZE} — there may be more.
          </p>
        )}
        <div className="mt-3 flex flex-col divide-y divide-text-muted/10">
          {questionnaires.length === 0 && (
            <p className="py-6 font-body text-text-muted">
              No submissions yet.
            </p>
          )}
          {questionnaires.map((q) => (
            <div key={q.id} className="py-6">
              <div className="flex items-baseline justify-between">
                <p className="font-body text-lg text-text-primary">
                  {q.clientName}{" "}
                  <span className="font-body text-sm text-text-muted">
                    {q.clientEmail}
                  </span>
                </p>
                <p className="font-body text-xs text-text-muted">
                  {q.createdAt.toLocaleDateString()}
                </p>
              </div>
              <dl className="mt-2 grid gap-1 font-body text-sm text-text-secondary">
                <div>
                  <dt className="inline font-semibold text-text-primary">
                    Goals:{" "}
                  </dt>
                  <dd className="inline">{q.goals}</dd>
                </div>
                <div>
                  <dt className="inline font-semibold text-text-primary">
                    Activity level:{" "}
                  </dt>
                  <dd className="inline">{q.activityLevel}</dd>
                </div>
                {q.injuriesLimitations && (
                  <div>
                    <dt className="inline font-semibold text-text-primary">
                      Injuries/limitations:{" "}
                    </dt>
                    <dd className="inline">{q.injuriesLimitations}</dd>
                  </div>
                )}
                <div>
                  <dt className="inline font-semibold text-text-primary">
                    Waiver:{" "}
                  </dt>
                  <dd className="inline">
                    {q.waiverSignedAt
                      ? `Signed ${q.waiverSignedAt.toLocaleDateString()}`
                      : "Not signed"}
                  </dd>
                </div>
              </dl>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const isConfirmed = status === "confirmed";
  return (
    <span className={`admin-badge ${isConfirmed ? "admin-badge-positive" : "admin-badge-neutral"}`}>
      {status.replace("_", " ")}
    </span>
  );
}

function Stat({
  label,
  value,
  sub,
}: {
  label: string;
  value: number;
  sub?: string;
}) {
  return (
    <div className="border border-text-muted/15 p-4">
      {/* Electric blue is the locked "data-only" accent (Brand Identity,
          prompt.md) — orange is CTA-only, a KPI number is neither. */}
      <p className="font-display text-3xl font-extrabold text-accent-data">
        {value}
      </p>
      <p className="mt-1 font-body text-xs text-text-muted uppercase">
        {label}
      </p>
      {sub && (
        <p className="mt-1 font-body text-xs text-text-secondary">
          {sub} conversion
        </p>
      )}
    </div>
  );
}
