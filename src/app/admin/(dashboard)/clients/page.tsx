import Link from "next/link";
import { sql } from "drizzle-orm";
import { DollarSign, Repeat, UserCheck, Users } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import PageHeading from "@/components/admin/PageHeading";
import TableFilters from "@/components/admin/TableFilters";
import TablePagination, { parsePage } from "@/components/admin/TablePagination";
import KpiCard from "@/components/admin/dashboard/KpiCard";
import { db } from "@/lib/db";
import { BOOKING_TIMEZONE } from "@/lib/bookingConfig";
import { formatMoney, rate } from "@/lib/adminMetricsMath";
import { likePattern } from "@/lib/adminQuery";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

// A "client" is everyone who has booked anything, keyed by lower-cased
// email (the only identity this app has — there are no accounts).
const CLIENTS_CTE = sql`
  with per_client as (
    select lower(b.client_email) as email,
           (array_agg(b.client_name order by b.created_at desc))[1] as name,
           min(b.created_at) as first_seen,
           count(*) filter (where b.session_type = 'discovery_call' and b.status = 'confirmed') as calls,
           count(*) filter (where b.session_type = 'training_session' and b.status = 'confirmed') as sessions,
           max(b.scheduled_start) filter (where b.status = 'confirmed' and b.scheduled_start < now()) as last_session,
           min(b.scheduled_start) filter (where b.status = 'confirmed' and b.scheduled_start >= now()) as next_session,
           max(greatest(b.created_at, b.scheduled_start)) as last_activity
    from bookings b
    group by 1
  ),
  clients as (
    select pc.*,
           coalesce((select sum(cs.amount_cents - coalesce(cs.refunded_cents, 0)) from checkout_sessions cs
                     where lower(cs.client_email) = pc.email and cs.status = 'completed'), 0) as revenue_cents,
           exists (select 1 from questionnaire_responses q
                   where lower(q.client_email) = pc.email and q.waiver_signed_at is not null) as waiver_signed
    from per_client pc
  )`;

const SEGMENTS: Record<string, ReturnType<typeof sql>> = {
  paying: sql`sessions >= 1`,
  repeat: sql`sessions >= 2`,
  leads: sql`sessions = 0 and calls >= 1`,
};

type ClientRow = {
  email: string;
  name: string;
  first_seen: string;
  calls: string;
  sessions: string;
  last_session: string | null;
  next_session: string | null;
  revenue_cents: string;
  waiver_signed: boolean;
};

function fmtDate(d: string | null) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-US", {
    timeZone: BOOKING_TIMEZONE,
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function Waiver({ signed, sessions, hideEmpty }: { signed: boolean; sessions: number; hideEmpty?: boolean }) {
  if (signed) {
    return (
      <Badge variant="outline" className="border-primary/40 bg-primary/10 text-primary">
        {hideEmpty ? "Waiver signed" : "Signed"}
      </Badge>
    );
  }
  if (sessions > 0) {
    return (
      <Badge variant="outline" className="border-destructive/40 text-destructive">
        {hideEmpty ? "Waiver missing" : "Missing"}
      </Badge>
    );
  }
  return hideEmpty ? null : <span className="text-muted-foreground">—</span>;
}

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; segment?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const filters = [sql`true`];
  if (sp.q) {
    const p = likePattern(sp.q);
    filters.push(sql`(name ilike ${p} or email ilike ${p})`);
  }
  if (sp.segment && SEGMENTS[sp.segment]) filters.push(SEGMENTS[sp.segment]);
  const where = sql.join(filters, sql` and `);

  const [list, totals, summary] = await Promise.all([
    db.execute(sql`${CLIENTS_CTE}
      select * from clients where ${where}
      order by last_activity desc nulls last, email
      limit ${PAGE_SIZE} offset ${(page - 1) * PAGE_SIZE}`) as unknown as Promise<ClientRow[]>,
    db.execute(sql`${CLIENTS_CTE} select count(*) as n from clients where ${where}`) as unknown as Promise<
      { n: string }[]
    >,
    db.execute(sql`${CLIENTS_CTE}
      select count(*) as contacts,
             count(*) filter (where sessions >= 1) as paying,
             count(*) filter (where sessions >= 2) as repeaters,
             coalesce(sum(sessions), 0) as total_sessions,
             coalesce(sum(revenue_cents), 0) as revenue_cents
      from clients`) as unknown as Promise<
      { contacts: string; paying: string; repeaters: string; total_sessions: string; revenue_cents: string }[]
    >,
  ]);
  const s = summary[0];
  const paying = Number(s.paying);
  const repeatRate = rate(Number(s.repeaters), paying);
  const avgSessions = paying ? Number(s.total_sessions) / paying : null;

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 p-4 md:p-6">
      <PageHeading title="Clients" description="Everyone who has booked, grouped by email — all time." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard title="Contacts" icon={Users} value={s.contacts} hint="booked a call or session" />
        <KpiCard title="Paying clients" icon={UserCheck} value={String(paying)} hint="at least one paid session" />
        <KpiCard
          title="Repeat clients"
          icon={Repeat}
          value={repeatRate === null ? "—" : `${Math.round(repeatRate)}%`}
          hint={`${s.repeaters} came back for 2+ sessions${avgSessions ? ` · ${avgSessions.toFixed(1)} sessions each on average` : ""}`}
        />
        <KpiCard
          title="Lifetime revenue"
          icon={DollarSign}
          value={formatMoney(Number(s.revenue_cents))}
          hint={paying ? `${formatMoney(Math.round(Number(s.revenue_cents) / paying))} per paying client` : undefined}
        />
      </div>

      <Card className="gap-4">
        <CardHeader>
          <TableFilters
            placeholder="Search name or email"
            filters={[
              {
                param: "segment",
                label: "Clients",
                options: [
                  { value: "paying", label: "Paying" },
                  { value: "repeat", label: "Repeat (2+ sessions)" },
                  { value: "leads", label: "Leads (call only)" },
                ],
              },
            ]}
          />
        </CardHeader>
        <CardContent className="px-0">
          {/* Phones: one tappable card per client instead of a wide table. */}
          <ul className="flex flex-col gap-3 px-4 md:hidden">
            {list.length === 0 && (
              <li className="py-10 text-center text-sm text-muted-foreground">No clients match.</li>
            )}
            {list.map((c) => (
              <li key={c.email}>
                <Link
                  href={`/admin/clients/${encodeURIComponent(c.email)}`}
                  className="block rounded-lg border p-4 transition-colors hover:bg-muted/50"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{c.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{c.email}</p>
                    </div>
                    <Waiver signed={!!c.waiver_signed} sessions={Number(c.sessions)} hideEmpty />
                  </div>
                  <p className="mt-3 text-sm">
                    {plural(Number(c.sessions), "session")} · {plural(Number(c.calls), "call")}
                    <span className="text-muted-foreground"> · </span>
                    <span className="tabular-nums">{formatMoney(Number(c.revenue_cents))}</span>
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {c.next_session
                      ? `Next session ${fmtDate(c.next_session)}`
                      : c.last_session
                        ? `Last session ${fmtDate(c.last_session)}`
                        : `First booked ${fmtDate(c.first_seen)}`}
                  </p>
                </Link>
              </li>
            ))}
          </ul>

          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-6">Client</TableHead>
                  <TableHead>First booked</TableHead>
                  <TableHead className="text-right">Calls</TableHead>
                  <TableHead className="text-right">Sessions</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                  <TableHead>Last session</TableHead>
                  <TableHead>Next session</TableHead>
                  <TableHead className="pr-6">Waiver</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                      No clients match.
                    </TableCell>
                  </TableRow>
                )}
                {list.map((c) => (
                  <TableRow key={c.email}>
                    <TableCell className="pl-6">
                      <Link
                        href={`/admin/clients/${encodeURIComponent(c.email)}`}
                        className="font-medium hover:underline"
                      >
                        {c.name}
                      </Link>
                      <p className="text-xs text-muted-foreground">{c.email}</p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{fmtDate(c.first_seen)}</TableCell>
                    <TableCell className="text-right tabular-nums">{c.calls}</TableCell>
                    <TableCell className="text-right tabular-nums">{c.sessions}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMoney(Number(c.revenue_cents))}</TableCell>
                    <TableCell className="whitespace-nowrap">{fmtDate(c.last_session)}</TableCell>
                    <TableCell className="whitespace-nowrap">{fmtDate(c.next_session)}</TableCell>
                    <TableCell className="pr-6">
                      <Waiver signed={!!c.waiver_signed} sessions={Number(c.sessions)} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <TablePagination
            page={page}
            pageSize={PAGE_SIZE}
            total={Number(totals[0]?.n ?? 0)}
            basePath="/admin/clients"
            params={{ q: sp.q, segment: sp.segment }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
