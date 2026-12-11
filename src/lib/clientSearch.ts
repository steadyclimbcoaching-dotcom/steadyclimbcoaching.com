import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

/**
 * The header search: find a client by any part of their name or email.
 * A client is everyone who has booked or filled in the questionnaire,
 * identified by lower-cased email and shown with the name they used last.
 * Names they used before still match ("Ana Lopez" who now books as
 * "Ana Lopez-Hart").
 */

export interface ClientHit {
  email: string;
  name: string;
  /** Next held session, if any. */
  nextSession: Date | null;
  /** Confirmed bookings of any kind. */
  bookings: number;
}

const escapeLike = (q: string) => q.replace(/[\\%_]/g, (c) => `\\${c}`);

export async function searchClients(query: string, limit = 8): Promise<ClientHit[]> {
  const q = query.trim().slice(0, 100);
  if (!q) return [];
  const contains = `%${escapeLike(q)}%`;
  // Names or emails that start with what was typed come first; a word
  // inside the name ("lopez") counts as a start too.
  const starts = `${escapeLike(q)}%`;
  const wordStarts = `% ${escapeLike(q)}%`;

  const rows = (await db.execute(sql`
    with people as (
      select lower(client_email) as email, client_name as name, created_at as at from bookings
      union all
      select lower(client_email), client_name, created_at from questionnaire_responses
    ),
    latest as (
      select distinct on (email) email, name, at from people order by email, at desc
    ),
    matched as (
      select l.* from latest l
      where l.email in (select email from people where name ilike ${contains} or email ilike ${contains})
    )
    select m.email, m.name,
      (select min(b.scheduled_start) from bookings b
        where lower(b.client_email) = m.email
          and b.status in ('confirmed', 'pending_payment')
          and b.scheduled_start > now()) as next_session,
      (select count(*) from bookings b where lower(b.client_email) = m.email and b.status = 'confirmed') as bookings
    from matched m
    order by (m.name ilike ${starts} or m.name ilike ${wordStarts} or m.email ilike ${starts}) desc, m.at desc
    limit ${limit}
  `)) as unknown as { email: string; name: string; next_session: string | Date | null; bookings: string | number }[];

  return rows.map((r) => ({
    email: r.email,
    name: r.name,
    nextSession: r.next_session ? new Date(r.next_session) : null,
    bookings: Number(r.bookings),
  }));
}
