import { sql, type SQL } from "drizzle-orm";
import { db } from "@/lib/db";
import { likePattern } from "@/lib/adminQuery";
import { csvDate, csvDollars, toCsv } from "@/lib/csv";

/**
 * The Clients page list. A "client" is everyone who has booked anything,
 * keyed by lower-cased email (the only identity this app has: there are
 * no accounts).
 */

/** Trained before, nothing booked, no session for this long. */
export const LAPSED_DAYS = 28;
/** Had a strategy call this long ago, never booked a session, nothing booked. */
export const COLD_DAYS = 7;

const CLIENTS_CTE = sql`
  with per_client as (
    select lower(b.client_email) as email,
           (array_agg(b.client_name order by b.created_at desc))[1] as name,
           min(b.created_at) as first_seen,
           count(*) filter (where b.session_type = 'discovery_call' and b.status = 'confirmed') as calls,
           count(*) filter (where b.session_type = 'training_session' and b.status = 'confirmed') as sessions,
           max(b.scheduled_start) filter (where b.status = 'confirmed' and b.scheduled_start < now()) as last_session,
           max(b.scheduled_start) filter (where b.session_type = 'discovery_call' and b.status = 'confirmed'
                                          and b.scheduled_start < now()) as last_call,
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
                   where lower(q.client_email) = pc.email and q.waiver_signed_at is not null) as waiver_signed,
           coalesce((select array_agg(t.tag order by t.tag <> 'VIP', t.tag) from client_tags t
                     where t.client_email = pc.email), '{}') as tags
    from per_client pc
  )`;

export const SEGMENTS = {
  paying: { label: "Paying", where: sql`sessions >= 1` },
  repeat: { label: "Repeat (2+ sessions)", where: sql`sessions >= 2` },
  leads: { label: "Leads (call only)", where: sql`sessions = 0 and calls >= 1` },
  lapsed: {
    label: "Gone quiet",
    where: sql`sessions >= 1 and next_session is null and last_session < now() - make_interval(days => ${LAPSED_DAYS})`,
  },
  cold: {
    label: "Gone cold",
    where: sql`sessions = 0 and calls >= 1 and next_session is null and last_call < now() - make_interval(days => ${COLD_DAYS})`,
  },
} satisfies Record<string, { label: string; where: SQL }>;
export type Segment = keyof typeof SEGMENTS;
/** The segments where Richard is meant to get back in touch. */
export const REACH_OUT: readonly Segment[] = ["lapsed", "cold"];

// Sortable columns. Empty values (no next session, say) always go last.
export const SORTS = {
  activity: { column: sql`last_activity`, firstDir: "desc" },
  name: { column: sql`lower(name)`, firstDir: "asc" },
  first: { column: sql`first_seen`, firstDir: "desc" },
  calls: { column: sql`calls`, firstDir: "desc" },
  sessions: { column: sql`sessions`, firstDir: "desc" },
  revenue: { column: sql`revenue_cents`, firstDir: "desc" },
  last: { column: sql`last_session`, firstDir: "desc" },
  next: { column: sql`next_session`, firstDir: "asc" },
} satisfies Record<string, { column: SQL; firstDir: "asc" | "desc" }>;
export type SortKey = keyof typeof SORTS;
export type SortDir = "asc" | "desc";

export interface ClientListParams {
  q?: string;
  segment?: string;
  /** Only clients with this tag. */
  tag?: string;
  sort?: string;
  dir?: string;
}

export function parseClientListParams(p: ClientListParams) {
  const segment = p.segment && p.segment in SEGMENTS ? (p.segment as Segment) : undefined;
  const reachOut = segment !== undefined && REACH_OUT.includes(segment);
  // In a reach-out list, the people who've been quiet longest come first.
  const sort = p.sort && p.sort in SORTS ? (p.sort as SortKey) : reachOut ? "last" : "activity";
  const dir: SortDir =
    p.dir === "asc" || p.dir === "desc" ? p.dir : reachOut && !p.sort ? "asc" : SORTS[sort].firstDir;
  const tag = p.tag?.trim().slice(0, 64) || undefined;
  return { q: p.q?.trim() || undefined, segment, tag, sort, dir };
}

export interface ClientRow {
  email: string;
  name: string;
  firstSeen: Date;
  calls: number;
  sessions: number;
  lastSession: Date | null;
  lastCall: Date | null;
  nextSession: Date | null;
  revenueCents: number;
  waiverSigned: boolean;
  tags: string[];
}

type RawRow = {
  email: string;
  name: string;
  first_seen: string | Date;
  calls: string | number;
  sessions: string | number;
  last_session: string | Date | null;
  last_call: string | Date | null;
  next_session: string | Date | null;
  revenue_cents: string | number;
  waiver_signed: boolean;
  tags: string[] | string | null;
};

/** postgres-js returns text[] as an array; be forgiving if it comes back as "{a,b}". */
function parseTags(v: RawRow["tags"]): string[] {
  if (Array.isArray(v)) return v;
  if (!v || v === "{}") return [];
  return v
    .slice(1, -1)
    .split(",")
    .map((t) => t.replace(/^"|"$/g, ""));
}

const toDate = (v: string | Date | null) => (v ? new Date(v) : null);

export async function listClients(params: ClientListParams, page = 1, pageSize = 20) {
  const { q, segment, tag, sort, dir } = parseClientListParams(params);
  const filters = [sql`true`];
  if (q) {
    const p = likePattern(q);
    filters.push(sql`(name ilike ${p} or email ilike ${p})`);
  }
  if (segment) filters.push(SEGMENTS[segment].where);
  if (tag) filters.push(sql`${tag} = any(tags)`);
  const where = sql.join(filters, sql` and `);
  const order = sql`${SORTS[sort].column} ${dir === "asc" ? sql`asc` : sql`desc`} nulls last, email`;

  const [rows, total, reachOut] = await Promise.all([
    db.execute(sql`${CLIENTS_CTE}
      select * from clients where ${where}
      order by ${order}
      limit ${pageSize} offset ${(page - 1) * pageSize}`) as unknown as Promise<RawRow[]>,
    db.execute(sql`${CLIENTS_CTE} select count(*) as n from clients where ${where}`) as unknown as Promise<
      { n: string }[]
    >,
    db.execute(sql`${CLIENTS_CTE}
      select count(*) filter (where ${SEGMENTS.lapsed.where}) as lapsed,
             count(*) filter (where ${SEGMENTS.cold.where}) as cold
      from clients`) as unknown as Promise<{ lapsed: string; cold: string }[]>,
  ]);

  return {
    rows: rows.map(
      (r): ClientRow => ({
        email: r.email,
        name: r.name,
        firstSeen: new Date(r.first_seen),
        calls: Number(r.calls),
        sessions: Number(r.sessions),
        lastSession: toDate(r.last_session),
        lastCall: toDate(r.last_call),
        nextSession: toDate(r.next_session),
        revenueCents: Number(r.revenue_cents),
        waiverSigned: !!r.waiver_signed,
        tags: parseTags(r.tags),
      }),
    ),
    total: Number(total[0]?.n ?? 0),
    reachOut: { lapsed: Number(reachOut[0]?.lapsed ?? 0), cold: Number(reachOut[0]?.cold ?? 0) },
    params: { q, segment, tag, sort, dir },
  };
}

export async function clientSummary() {
  const [s] = (await db.execute(sql`${CLIENTS_CTE}
      select count(*) as contacts,
             count(*) filter (where sessions >= 1) as paying,
             count(*) filter (where sessions >= 2) as repeaters,
             coalesce(sum(sessions), 0) as total_sessions,
             coalesce(sum(revenue_cents), 0) as revenue_cents
      from clients`)) as unknown as {
    contacts: string;
    paying: string;
    repeaters: string;
    total_sessions: string;
    revenue_cents: string;
  }[];
  return {
    contacts: Number(s.contacts),
    paying: Number(s.paying),
    repeaters: Number(s.repeaters),
    totalSessions: Number(s.total_sessions),
    revenueCents: Number(s.revenue_cents),
  };
}

export function clientsCsv(rows: ClientRow[]): string {
  return toCsv(
    [
      "Name",
      "Email",
      "First booked",
      "Strategy calls",
      "Sessions",
      "Revenue",
      "Last session",
      "Next session",
      "Waiver signed",
      "Tags",
    ],
    rows.map((c) => [
      c.name,
      c.email,
      csvDate(c.firstSeen),
      c.calls,
      c.sessions,
      csvDollars(c.revenueCents),
      csvDate(c.lastSession),
      csvDate(c.nextSession),
      c.waiverSigned ? "Yes" : "No",
      c.tags.join("; "),
    ]),
  );
}
