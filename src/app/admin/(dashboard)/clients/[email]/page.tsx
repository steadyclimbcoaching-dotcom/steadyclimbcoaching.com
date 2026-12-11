import ClientTagsEditor from "@/components/admin/ClientTagsEditor";
import { allTags, tagsFor } from "@/lib/clientTags";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq, sql } from "drizzle-orm";
import {
  ArrowLeft,
  CalendarCheck,
  CalendarClock,
  CalendarPlus,
  CalendarX,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Mail,
  ShieldCheck,
  StickyNote,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import AddBookingButton from "@/components/admin/AddBookingButton";
import BookingStatusBadge, { sessionTypeLabel } from "@/components/admin/BookingStatusBadge";
import CancelBookingButton from "@/components/admin/CancelBookingButton";
import MarkPaidButton from "@/components/admin/MarkPaidButton";
import ClientNotes from "@/components/admin/ClientNotes";
import CopyLinkButton from "@/components/admin/CopyLinkButton";
import {
  EarlierVersions,
  QuestionnaireAnswers,
  formatQuestionnaireDate,
} from "@/components/admin/QuestionnaireAnswers";
import { db } from "@/lib/db";
import { bookings, checkoutSessions, clientNotes, questionnaireResponses } from "@/lib/db/schema";
import { BOOKING_TIMEZONE } from "@/lib/bookingConfig";
import { formatMoney } from "@/lib/adminMetricsMath";
import { questionnaireUrlFor } from "@/lib/bookingEmails";
import { getQuestionnaireConfig, rootIdOf, versionsOf } from "@/lib/questionnaireStore";
import { questionnaireEditPath } from "@/lib/questionnaireToken";
import { getPricingConfig } from "@/lib/pricing";
import { buildClientTimeline, type TimelineKind } from "@/lib/clientTimeline";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
const TIMELINE_SHOWN = 12;

// Everything about one client in one place: who they are on the left;
// bookings, questionnaire and notes in tabs; their history underneath.
// Both admin roles. The client is identified by lower-cased email.

function fmt(d: Date, opts: Intl.DateTimeFormatOptions) {
  return d.toLocaleString("en-US", { timeZone: BOOKING_TIMEZONE, ...opts });
}
// The year only when it isn't this one.
const thisYear = (d: Date) => fmt(d, { year: "numeric" }) === fmt(new Date(), { year: "numeric" });
const formatWhen = (d: Date) =>
  fmt(d, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: thisYear(d) ? undefined : "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
const formatDay = (d: Date) => fmt(d, { month: "short", day: "numeric", year: thisYear(d) ? undefined : "numeric" });
const formatTime = (d: Date) => fmt(d, { hour: "numeric", minute: "2-digit" });

function initials(name: string) {
  const parts = name.replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}

const TIMELINE_ICON: Record<TimelineKind, { icon: LucideIcon; tone: string }> = {
  booked: { icon: CalendarPlus, tone: "bg-sky-500/15 text-sky-700 dark:text-sky-300" },
  cancelled: { icon: CalendarX, tone: "bg-red-500/10 text-red-700 dark:text-red-300" },
  added: { icon: CalendarPlus, tone: "bg-sky-500/15 text-sky-700 dark:text-sky-300" },
  paid: { icon: CreditCard, tone: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  refunded: { icon: Undo2, tone: "bg-amber-500/15 text-amber-700 dark:text-amber-300" },
  session: { icon: CheckCircle2, tone: "bg-primary/10 text-primary" },
  questionnaire: { icon: ClipboardList, tone: "bg-violet-500/15 text-violet-700 dark:text-violet-300" },
  waiver: { icon: ShieldCheck, tone: "bg-violet-500/15 text-violet-700 dark:text-violet-300" },
  note: { icon: StickyNote, tone: "bg-muted text-muted-foreground" },
  follow_up: { icon: Mail, tone: "bg-muted text-muted-foreground" },
};

type Row = {
  b: typeof bookings.$inferSelect;
  amountCents: number | null;
  currency: string | null;
  kind: string | null;
  completedAt: Date | null;
  refundedCents: number | null;
  refundedAt: Date | null;
};

function PaidLine({ b, amountCents, currency, refundedAt, kind }: Row) {
  if (amountCents != null) {
    const amount = formatMoney(amountCents, currency ?? "usd");
    if (refundedAt) return <span className="text-muted-foreground line-through">{amount}</span>;
    return (
      <span>
        {amount}
        {kind === "offsite" && <span className="text-muted-foreground"> off-site</span>}
      </span>
    );
  }
  if (b.manualPayment === "unpaid" && b.status !== "cancelled") {
    return <span className="text-amber-600 dark:text-amber-500">Unpaid</span>;
  }
  if (b.manualPayment === "free" || b.sessionType === "discovery_call") return <span>Free</span>;
  return null;
}

function BookingItem({ row, now, priceCents }: { row: Row; now: Date; priceCents: number }) {
  const { b, amountCents, currency, refundedAt, kind } = row;
  const upcoming = b.scheduledEnd > now;
  const markPaid = b.manualPayment === "unpaid" && b.status === "confirmed" && amountCents == null;
  const cancel = upcoming || b.status === "cancelled";
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
      {/* A small calendar leaf: month over day. */}
      <div
        className={cn(
          "flex w-12 shrink-0 flex-col items-center rounded-md border py-1 leading-none",
          !upcoming && "text-muted-foreground",
        )}
      >
        <span className="text-[11px] font-medium">{fmt(b.scheduledStart, { month: "short" })}</span>
        <span className="mt-0.5 text-lg font-semibold tabular-nums">{fmt(b.scheduledStart, { day: "numeric" })}</span>
      </div>
      <div className="min-w-0 flex-1 basis-32 text-sm">
        <p className="truncate font-medium">{sessionTypeLabel(b.sessionType)}</p>
        <p className="text-xs text-muted-foreground sm:truncate">
          {fmt(b.scheduledStart, { weekday: "short" })} · {formatTime(b.scheduledStart)} – {formatTime(b.scheduledEnd)}
          {fmt(b.scheduledStart, { year: "numeric" }) !== fmt(now, { year: "numeric" }) &&
            ` · ${fmt(b.scheduledStart, { year: "numeric" })}`}
        </p>
      </div>
      <div className="hidden text-right text-sm tabular-nums sm:block">
        <PaidLine {...row} />
      </div>
      <div className="flex flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-2">
        <BookingStatusBadge status={b.status} />
        <span className="text-xs tabular-nums sm:hidden">
          <PaidLine {...row} />
        </span>
      </div>
      {(markPaid || cancel) && (
        // Phones: the buttons get their own line so the session keeps its room.
        <div className="-mr-2 flex basis-full items-center justify-end sm:basis-auto">
          {markPaid && <MarkPaidButton bookingId={b.id} clientName={b.clientName} defaultAmountCents={priceCents} />}
          {cancel && (
            <CancelBookingButton
              bookingId={b.id}
              clientName={b.clientName}
              status={b.status}
              startsAt={b.scheduledStart.toISOString()}
              payment={
                amountCents != null
                  ? { amountCents, currency: currency ?? "usd", refunded: !!refundedAt, offsite: kind === "offsite" }
                  : null
              }
            />
          )}
        </div>
      )}
    </li>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5 text-sm">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 truncate text-right">{children}</dd>
    </div>
  );
}

export default async function ClientDetailPage({ params }: { params: Promise<{ email: string }> }) {
  const email = decodeURIComponent((await params).email).toLowerCase();
  const sameEmail = (col: typeof bookings.clientEmail | typeof questionnaireResponses.clientEmail) =>
    sql`lower(${col}) = ${email}`;
  const now = new Date();

  const [history, notes, submissions, config, pricing, tags, tagsInUse] = await Promise.all([
    db
      .select({
        b: bookings,
        amountCents: checkoutSessions.amountCents,
        currency: checkoutSessions.currency,
        kind: checkoutSessions.kind,
        completedAt: checkoutSessions.completedAt,
        refundedCents: checkoutSessions.refundedCents,
        refundedAt: checkoutSessions.refundedAt,
      })
      .from(bookings)
      .leftJoin(
        checkoutSessions,
        and(eq(checkoutSessions.bookingId, bookings.id), eq(checkoutSessions.status, "completed")),
      )
      .where(sameEmail(bookings.clientEmail))
      .orderBy(desc(bookings.scheduledStart))
      .limit(200),
    db
      .select()
      .from(clientNotes)
      .where(eq(clientNotes.clientEmail, email))
      .orderBy(desc(clientNotes.createdAt))
      .limit(200),
    db
      .select({
        id: questionnaireResponses.id,
        root: sql<number>`coalesce(${questionnaireResponses.rootResponseId}, ${questionnaireResponses.id})`.mapWith(
          Number,
        ),
      })
      .from(questionnaireResponses)
      .where(sameEmail(questionnaireResponses.clientEmail))
      .limit(200),
    getQuestionnaireConfig(),
    getPricingConfig(),
    tagsFor(email),
    allTags(),
  ]);

  if (history.length === 0 && submissions.length === 0 && notes.length === 0) notFound();

  // Newest questionnaire chain first; each chain newest version first.
  const allVersions = await versionsOf([...new Set(submissions.map((s) => s.root))]);
  const chains = new Map<number, typeof allVersions>();
  for (const v of allVersions) chains.set(rootIdOf(v), [...(chains.get(rootIdOf(v)) ?? []), v]);
  const orderedChains = [...chains.values()].sort((a, b) => b[0].createdAt.getTime() - a[0].createdAt.getTime());
  const current = orderedChains[0]?.[0] ?? null;

  const name = current?.clientName ?? history[0]?.b.clientName ?? email;
  const held = (r: Row) => r.b.status === "confirmed" || r.b.status === "pending_payment";
  const upcoming = history.filter((r) => held(r) && r.b.scheduledEnd > now).reverse(); // soonest first
  const past = history.filter((r) => !(held(r) && r.b.scheduledEnd > now));
  const done = history.filter((r) => r.b.status === "confirmed" && r.b.scheduledEnd <= now);
  const trainingDone = done.filter((r) => r.b.sessionType === "training_session").length;
  const paidTraining = history.filter((r) => r.b.sessionType === "training_session" && r.b.status === "confirmed").length;
  const calls = history.filter((r) => r.b.sessionType === "discovery_call" && r.b.status === "confirmed").length;
  const revenue = history.reduce((s, r) => s + (r.amountCents ?? 0) - (r.refundedCents ?? 0), 0);
  const firstBooked = history.length ? new Date(Math.min(...history.map((r) => r.b.createdAt.getTime()))) : null;
  const lastSession = done[0]?.b.scheduledStart ?? null;
  const nextSession = upcoming[0]?.b.scheduledStart ?? null;
  const latestBookingId = history[0]?.b.id;
  const stage = paidTraining >= 2 ? "Repeat client" : paidTraining === 1 ? "Client" : "Lead";

  const timeline = buildClientTimeline(
    {
      bookings: history.map((r) => ({
        id: r.b.id,
        sessionType: r.b.sessionType,
        status: r.b.status,
        source: r.b.source,
        scheduledStart: r.b.scheduledStart,
        scheduledEnd: r.b.scheduledEnd,
        createdAt: r.b.createdAt,
        followUpSentAt: r.b.followUpSentAt,
        cancelledAt: r.b.cancelledAt,
        payment: r.amountCents != null || r.completedAt ? r : null,
      })),
      questionnaires: allVersions.map((v) => ({
        id: v.id,
        rootId: rootIdOf(v),
        createdAt: v.createdAt,
        waiverSignedAt: v.waiverSignedAt,
      })),
      notes,
    },
    { now, formatWhen },
  );

  const questionnaireLink = current ? (
    <CopyLinkButton
      url={`${SITE_URL}${questionnaireEditPath(rootIdOf(current), current.clientEmail)}`}
      label="Copy edit link"
    />
  ) : latestBookingId ? (
    <CopyLinkButton url={questionnaireUrlFor(email, latestBookingId)} label="Copy questionnaire link" />
  ) : null;

  const timelineItem = (e: (typeof timeline)[number], i: number) => {
    const { icon: Icon, tone } = TIMELINE_ICON[e.kind];
    return (
      <li key={i} className="group/item relative flex gap-3 pb-5 last:pb-0">
        {/* The connecting line, behind the icons. */}
        <span aria-hidden className="absolute top-8 bottom-0 left-[15px] w-px bg-border group-last/item:hidden" />
        <span className={cn("relative flex size-8 shrink-0 items-center justify-center rounded-full", tone)}>
          <Icon className="size-4" />
        </span>
        <div className="min-w-0 flex-1 pt-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <p className="text-sm font-medium">{e.title}</p>
            <time className="text-xs text-muted-foreground tabular-nums" dateTime={e.at.toISOString()}>
              {formatDay(e.at)}
            </time>
          </div>
          {e.detail && <p className="mt-0.5 text-sm break-words text-muted-foreground">{e.detail}</p>}
        </div>
      </li>
    );
  };

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-4 p-4 md:p-6">
      <Link
        href="/admin/clients"
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Clients
      </Link>

      <div className="grid items-start gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
        {/* Who they are */}
        <Card className="lg:sticky lg:top-20">
          <CardContent className="flex flex-col items-center text-center">
            <span className="flex size-20 items-center justify-center rounded-full bg-primary/10 text-2xl font-semibold text-primary">
              {initials(name)}
            </span>
            <h1 className="mt-3 text-xl font-semibold tracking-tight">{name}</h1>
            <p className="max-w-full truncate text-sm text-muted-foreground">{email}</p>
            <Badge variant="secondary" className="mt-2">
              {stage}
            </Badge>
            <div className="mt-4 w-full">
              <ClientTagsEditor email={email} initialTags={tags} suggestions={tagsInUse.map((t) => t.tag)} />
            </div>

            <div className="mt-5 grid w-full grid-cols-2 gap-3">
              <div className="rounded-lg border p-3">
                <CalendarCheck className="mx-auto size-4 text-muted-foreground" />
                <p className="mt-1 text-xl font-semibold tabular-nums">{trainingDone}</p>
                <p className="text-xs text-muted-foreground">Sessions done</p>
              </div>
              <div className="rounded-lg border p-3">
                <CalendarClock className="mx-auto size-4 text-muted-foreground" />
                <p className="mt-1 text-xl font-semibold tabular-nums">{upcoming.length}</p>
                <p className="text-xs text-muted-foreground">Coming up</p>
              </div>
            </div>

            <div className="mt-5 w-full text-left">
              <p className="text-sm font-medium">Details</p>
              <Separator className="my-2" />
              <dl>
                <Detail label="Total paid">{formatMoney(revenue)}</Detail>
                <Detail label="Strategy calls">{calls}</Detail>
                <Detail label="Next session">{nextSession ? fmt(nextSession, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "—"}</Detail>
                <Detail label="Last session">{lastSession ? formatDay(lastSession) : "—"}</Detail>
                <Detail label="First booked">{firstBooked ? formatDay(firstBooked) : "—"}</Detail>
                <Detail label="Waiver">
                  {current?.waiverSignedAt ? (
                    <span className="text-emerald-700 dark:text-emerald-400">
                      Signed {formatDay(current.waiverSignedAt)}
                    </span>
                  ) : (
                    <span className="text-amber-600 dark:text-amber-500">Not signed</span>
                  )}
                </Detail>
              </dl>
            </div>

            <div className="mt-5 flex w-full flex-wrap items-center justify-center gap-2">
              <AddBookingButton defaultClient={{ name, email }} />
              {questionnaireLink}
            </div>
          </CardContent>
        </Card>

        <div className="flex min-w-0 flex-col gap-6">
          <Tabs defaultValue="bookings">
            <TabsList className="w-full sm:w-fit">
              <TabsTrigger value="bookings">
                Bookings <span className="text-muted-foreground tabular-nums">{history.length}</span>
              </TabsTrigger>
              <TabsTrigger value="questionnaire">
                Questionnaire
                {!current && <span className="size-1.5 rounded-full bg-amber-500" aria-label="not filled in" />}
              </TabsTrigger>
              <TabsTrigger value="notes">
                Notes <span className="text-muted-foreground tabular-nums">{notes.length}</span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="bookings">
              <Card className="gap-2">
                <CardHeader>
                  <CardTitle>Coming up</CardTitle>
                </CardHeader>
                <CardContent>
                  {upcoming.length === 0 ? (
                    <p className="py-2 text-sm text-muted-foreground">Nothing booked.</p>
                  ) : (
                    <ul className="divide-y">
                      {upcoming.map((r) => (
                        <BookingItem key={r.b.id} row={r} now={now} priceCents={pricing.amountCents} />
                      ))}
                    </ul>
                  )}
                </CardContent>
                {past.length > 0 && (
                  <>
                    <CardHeader className="mt-4">
                      <CardTitle>Past</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ul className="divide-y">
                        {past.map((r) => (
                          <BookingItem key={r.b.id} row={r} now={now} priceCents={pricing.amountCents} />
                        ))}
                      </ul>
                    </CardContent>
                  </>
                )}
              </Card>
            </TabsContent>

            <TabsContent value="questionnaire">
              <Card>
                <CardHeader>
                  <CardTitle>Questionnaire</CardTitle>
                  <CardDescription>
                    {current
                      ? `Latest answers, submitted ${formatQuestionnaireDate(current.createdAt)}.`
                      : "Not filled out yet. Copy the link to send it again."}
                  </CardDescription>
                  <CardAction>{questionnaireLink}</CardAction>
                </CardHeader>
                {current && (
                  <CardContent>
                    <QuestionnaireAnswers row={current} config={config} />
                    <EarlierVersions versions={orderedChains[0].slice(1)} config={config} />
                    {orderedChains.length > 1 && (
                      <EarlierVersions versions={orderedChains.slice(1).flat()} config={config} />
                    )}
                  </CardContent>
                )}
              </Card>
            </TabsContent>

            <TabsContent value="notes">
              <Card>
                <CardHeader>
                  <CardTitle>Notes</CardTitle>
                  <CardDescription>Private — only visible in the admin.</CardDescription>
                </CardHeader>
                <CardContent>
                  <ClientNotes
                    email={email}
                    notes={notes.map((n) => ({
                      id: n.id,
                      body: n.body,
                      authorRole: n.authorRole,
                      createdAt: n.createdAt.toISOString(),
                    }))}
                  />
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          <Card>
            <CardHeader>
              <CardTitle>History</CardTitle>
              <CardDescription>Everything that&apos;s happened with {name.split(/\s+/)[0]}, newest first.</CardDescription>
            </CardHeader>
            <CardContent>
              {timeline.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nothing yet.</p>
              ) : (
                <>
                  <ol>{timeline.slice(0, TIMELINE_SHOWN).map(timelineItem)}</ol>
                  {timeline.length > TIMELINE_SHOWN && (
                    <details className="group mt-5">
                      <summary className="cursor-pointer text-sm text-muted-foreground hover:text-foreground">
                        <span className="group-open:hidden">Show {timeline.length - TIMELINE_SHOWN} earlier</span>
                        <span className="hidden group-open:inline">Hide earlier</span>
                      </summary>
                      <ol className="mt-5">{timeline.slice(TIMELINE_SHOWN).map(timelineItem)}</ol>
                    </details>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
