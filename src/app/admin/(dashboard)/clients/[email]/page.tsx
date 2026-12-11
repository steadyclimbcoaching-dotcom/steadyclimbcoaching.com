import Link from "next/link";
import AddBookingButton from "@/components/admin/AddBookingButton";
import { notFound } from "next/navigation";
import { and, desc, eq, sql } from "drizzle-orm";
import { ArrowLeft, CalendarCheck, DollarSign, PhoneCall, ShieldCheck } from "lucide-react";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import KpiCard from "@/components/admin/dashboard/KpiCard";
import BookingStatusBadge, { sessionTypeLabel } from "@/components/admin/BookingStatusBadge";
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

export const dynamic = "force-dynamic";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

// Everything about one client in one place: their bookings, their
// questionnaire (latest version + history), and Richard's private notes.
// Both admin roles. The client is identified by lower-cased email.
function formatWhen(d: Date) {
  return d.toLocaleString("en-US", {
    timeZone: BOOKING_TIMEZONE,
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default async function ClientDetailPage({ params }: { params: Promise<{ email: string }> }) {
  const email = decodeURIComponent((await params).email).toLowerCase();
  const sameEmail = (col: typeof bookings.clientEmail | typeof questionnaireResponses.clientEmail) =>
    sql`lower(${col}) = ${email}`;

  const [history, notes, submissions, config] = await Promise.all([
    db
      .select({
        b: bookings,
        amountCents: checkoutSessions.amountCents,
        currency: checkoutSessions.currency,
        refundedCents: checkoutSessions.refundedCents,
      })
      .from(bookings)
      .leftJoin(
        checkoutSessions,
        and(eq(checkoutSessions.bookingId, bookings.id), eq(checkoutSessions.status, "completed")),
      )
      .where(sameEmail(bookings.clientEmail))
      .orderBy(desc(bookings.scheduledStart))
      .limit(100),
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
  ]);

  if (history.length === 0 && submissions.length === 0 && notes.length === 0) notFound();

  // Newest questionnaire chain first; each chain newest version first.
  const allVersions = await versionsOf([...new Set(submissions.map((s) => s.root))]);
  const chains = new Map<number, typeof allVersions>();
  for (const v of allVersions) chains.set(rootIdOf(v), [...(chains.get(rootIdOf(v)) ?? []), v]);
  const orderedChains = [...chains.values()].sort((a, b) => b[0].createdAt.getTime() - a[0].createdAt.getTime());
  const current = orderedChains[0]?.[0] ?? null;

  const name = current?.clientName ?? history[0]?.b.clientName ?? email;
  const paid = history.filter((h) => h.b.sessionType === "training_session" && h.b.status === "confirmed");
  const calls = history.filter((h) => h.b.sessionType === "discovery_call" && h.b.status === "confirmed");
  const revenue = history.reduce((s, h) => s + (h.amountCents ?? 0) - (h.refundedCents ?? 0), 0);
  const latestBookingId = history[0]?.b.id;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 p-4 md:p-6">
      <div>
        <Link
          href="/admin/clients"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Clients
        </Link>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight">{name}</h1>
            <p className="truncate text-sm text-muted-foreground">{email}</p>
          </div>
          <AddBookingButton defaultClient={{ name, email }} />
        </div>
      </div>

      {/* Two across even on phones: these four are short. */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <KpiCard title="Paid sessions" icon={CalendarCheck} value={String(paid.length)} />
        <KpiCard title="Strategy calls" icon={PhoneCall} value={String(calls.length)} />
        <KpiCard title="Revenue" icon={DollarSign} value={formatMoney(revenue)} />
        <KpiCard
          title="Waiver"
          icon={ShieldCheck}
          value={current?.waiverSignedAt ? "Signed" : "Not signed"}
          hint={current?.waiverSignedAt ? formatQuestionnaireDate(current.waiverSignedAt) : undefined}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-5 [&>*]:min-w-0">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Questionnaire</CardTitle>
            <CardDescription>
              {current
                ? `Latest answers, submitted ${formatQuestionnaireDate(current.createdAt)}.`
                : "Not filled out yet."}
            </CardDescription>
            <CardAction>
              {current ? (
                <CopyLinkButton
                  url={`${SITE_URL}${questionnaireEditPath(rootIdOf(current), current.clientEmail)}`}
                  label="Copy edit link"
                />
              ) : latestBookingId ? (
                <CopyLinkButton url={questionnaireUrlFor(email, latestBookingId)} label="Copy questionnaire link" />
              ) : null}
            </CardAction>
          </CardHeader>
          <CardContent>
            {current && (
              <>
                <QuestionnaireAnswers row={current} config={config} />
                <EarlierVersions versions={orderedChains[0].slice(1)} config={config} />
                {orderedChains.length > 1 && (
                  <EarlierVersions versions={orderedChains.slice(1).flat()} config={config} />
                )}
              </>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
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
      </div>

      <Card className="gap-4">
        <CardHeader>
          <CardTitle>Bookings</CardTitle>
        </CardHeader>
        <CardContent className="px-0">
          <ul className="flex flex-col divide-y border-t md:hidden">
            {history.length === 0 && <li className="py-8 text-center text-sm text-muted-foreground">No bookings.</li>}
            {history.map(({ b, amountCents, currency }) => (
              <li key={b.id} className="flex items-center justify-between gap-3 px-6 py-3">
                <div className="min-w-0 text-sm">
                  <p className="font-medium">
                    {sessionTypeLabel(b.sessionType)}
                    {amountCents != null && (
                      <span className="font-normal text-muted-foreground tabular-nums">
                        {" "}
                        · {formatMoney(amountCents, currency ?? "usd")}
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">{formatWhen(b.scheduledStart)}</p>
                </div>
                <BookingStatusBadge status={b.status} />
              </li>
            ))}
          </ul>
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-6">Session</TableHead>
                  <TableHead>When</TableHead>
                  <TableHead className="text-right">Paid</TableHead>
                  <TableHead className="pr-6 text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                      No bookings.
                    </TableCell>
                  </TableRow>
                )}
                {history.map(({ b, amountCents, currency }) => (
                  <TableRow key={b.id}>
                    <TableCell className="pl-6">{sessionTypeLabel(b.sessionType)}</TableCell>
                    <TableCell className="whitespace-nowrap">{formatWhen(b.scheduledStart)}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {amountCents != null ? formatMoney(amountCents, currency ?? "usd") : "—"}
                    </TableCell>
                    <TableCell className="pr-6 text-right">
                      <BookingStatusBadge status={b.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
