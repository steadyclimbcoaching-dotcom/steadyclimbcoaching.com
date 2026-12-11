import Link from "next/link";
import { ArrowRight, DollarSign, Download, Mail, Moon, Repeat, UserCheck, Users } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import PageHeading from "@/components/admin/PageHeading";
import TableFilters from "@/components/admin/TableFilters";
import TablePagination, { parsePage } from "@/components/admin/TablePagination";
import KpiCard from "@/components/admin/dashboard/KpiCard";
import SortableHead from "@/components/admin/SortableHead";
import CopyBookingLinkButton from "@/components/admin/CopyBookingLinkButton";
import { TagChip } from "@/components/admin/ClientTagsEditor";
import { allTags } from "@/lib/clientTags";
import { BOOKING_TIMEZONE } from "@/lib/bookingConfig";
import { formatMoney, rate } from "@/lib/adminMetricsMath";
import {
  COLD_DAYS,
  LAPSED_DAYS,
  REACH_OUT,
  SEGMENTS,
  SORTS,
  clientSummary,
  listClients,
  type ClientRow,
  type SortKey,
} from "@/lib/clientList";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;
const BASE = "/admin/clients";

function fmtDate(d: Date | null) {
  if (!d) return "—";
  return d.toLocaleDateString("en-US", {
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

/** "Quiet for 5 weeks", from their last session or call. */
function quietFor(c: ClientRow, now: Date) {
  const since = c.lastSession ?? c.lastCall;
  if (!since) return null;
  const days = Math.floor((now.getTime() - since.getTime()) / 86_400_000);
  return days < 14 ? `Quiet for ${plural(days, "day")}` : days < 120 ? `Quiet for ${Math.floor(days / 7)} weeks` : `Quiet for ${Math.floor(days / 30)} months`;
}

function ReachOutActions({ email }: { email: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button asChild variant="outline" size="sm">
        <a href={`mailto:${email}`}>
          <Mail />
          Email
        </a>
      </Button>
      <CopyBookingLinkButton showLabel variant="outline" />
    </div>
  );
}

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; segment?: string; tag?: string; page?: string; sort?: string; dir?: string }>;
}) {
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const [{ rows: list, total, reachOut, params }, s, tagsInUse] = await Promise.all([
    listClients(sp, page, PAGE_SIZE),
    clientSummary(),
    allTags(),
  ]);
  const paying = s.paying;
  const repeatRate = rate(s.repeaters, paying);
  const avgSessions = paying ? s.totalSessions / paying : null;
  const reachingOut = params.segment !== undefined && REACH_OUT.includes(params.segment);
  const quietTotal = reachOut.lapsed + reachOut.cold;
  const now = new Date();
  // Kept on every sort link and page link.
  const filterParams = { q: params.q, segment: params.segment, tag: params.tag };
  const pageParams = { ...filterParams, sort: sp.sort, dir: sp.dir };
  const exportQs = new URLSearchParams(
    Object.entries(pageParams).filter(([, v]) => v) as [string, string][],
  );
  const head = (label: string, key: SortKey, align: "left" | "right" = "left", className?: string) => (
    <SortableHead
      label={label}
      sortKey={key}
      firstDir={SORTS[key].firstDir}
      current={{ sort: params.sort, dir: params.dir }}
      basePath={BASE}
      params={filterParams}
      align={align}
      className={className}
    />
  );

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 p-4 md:p-6">
      <PageHeading title="Clients" description="Everyone who has booked, grouped by email — all time.">
        <Button asChild size="sm" variant="outline">
          {/* A plain link: the browser saves the file the route sends. Same search, filter and sort as the list. */}
          <a href={`/api/admin/clients/export?${exportQs}`} download aria-label="Export these clients as CSV">
            <Download />
            <span className="hidden sm:inline">Export CSV</span>
          </a>
        </Button>
      </PageHeading>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard title="Contacts" icon={Users} value={String(s.contacts)} hint="booked a call or session" />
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
          value={formatMoney(s.revenueCents)}
          hint={paying ? `${formatMoney(Math.round(s.revenueCents / paying))} per paying client` : undefined}
        />
      </div>

      {!reachingOut && quietTotal > 0 && (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 sm:flex-row sm:items-center">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400">
            <Moon className="size-4" />
          </span>
          <p className="flex-1 text-sm">
            <span className="font-medium">
              {[
                reachOut.lapsed > 0 && `${plural(reachOut.lapsed, "client")} ${reachOut.lapsed === 1 ? "has" : "have"} gone quiet`,
                reachOut.cold > 0 && `${plural(reachOut.cold, "lead")} ${reachOut.cold === 1 ? "has" : "have"} gone cold`,
              ]
                .filter(Boolean)
                .join(" and ")}
              .
            </span>{" "}
            <span className="text-muted-foreground">A quick message is often all it takes to get them booked again.</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {reachOut.lapsed > 0 && (
              <Button asChild size="sm" variant="outline">
                <Link href={`${BASE}?segment=lapsed`}>
                  Gone quiet <ArrowRight />
                </Link>
              </Button>
            )}
            {reachOut.cold > 0 && (
              <Button asChild size="sm" variant="outline">
                <Link href={`${BASE}?segment=cold`}>
                  Gone cold <ArrowRight />
                </Link>
              </Button>
            )}
          </div>
        </div>
      )}

      <Card className="gap-4">
        <CardHeader className="gap-3">
          {reachingOut && (
            <p className="text-sm text-muted-foreground">
              {params.segment === "lapsed"
                ? `Clients who've trained before but have nothing booked and no session in the last ${LAPSED_DAYS / 7} weeks. Longest quiet first.`
                : `People who had a strategy call over ${plural(COLD_DAYS, "day")} ago but never booked a session, and have nothing booked. Longest quiet first.`}
            </p>
          )}
          <TableFilters
            placeholder="Search name or email"
            filters={[
              {
                param: "segment",
                label: "Clients",
                options: Object.entries(SEGMENTS).map(([value, seg]) => ({ value, label: seg.label })),
              },
              ...(tagsInUse.length > 0 || params.tag
                ? [
                    {
                      param: "tag",
                      label: "Tags",
                      allLabel: "Any tag",
                      options: tagsInUse.map((t) => ({ value: t.tag, label: `${t.tag} (${t.clients})` })),
                    },
                  ]
                : []),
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
              <li key={c.email} className="rounded-lg border">
                <Link
                  href={`${BASE}/${encodeURIComponent(c.email)}`}
                  className="block rounded-lg p-4 transition-colors hover:bg-muted/50"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{c.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{c.email}</p>
                      {c.tags.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {c.tags.map((t) => (
                            <TagChip key={t} tag={t} />
                          ))}
                        </div>
                      )}
                    </div>
                    <Waiver signed={c.waiverSigned} sessions={c.sessions} hideEmpty />
                  </div>
                  <p className="mt-3 text-sm">
                    {plural(c.sessions, "session")} · {plural(c.calls, "call")}
                    <span className="text-muted-foreground"> · </span>
                    <span className="tabular-nums">{formatMoney(c.revenueCents)}</span>
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {reachingOut
                      ? `${quietFor(c, now)} · last ${fmtDate(c.lastSession)}`
                      : c.nextSession
                        ? `Next session ${fmtDate(c.nextSession)}`
                        : c.lastSession
                          ? `Last session ${fmtDate(c.lastSession)}`
                          : `First booked ${fmtDate(c.firstSeen)}`}
                  </p>
                </Link>
                {reachingOut && (
                  <div className="border-t px-4 py-3">
                    <ReachOutActions email={c.email} />
                  </div>
                )}
              </li>
            ))}
          </ul>

          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  {head("Client", "name", "left", "pl-6")}
                  {head("First booked", "first")}
                  {head("Calls", "calls", "right")}
                  {head("Sessions", "sessions", "right")}
                  {head("Revenue", "revenue", "right")}
                  {head("Last session", "last")}
                  {reachingOut ? null : head("Next session", "next")}
                  <TableHead className="pr-6">{reachingOut ? "Get in touch" : "Waiver"}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={reachingOut ? 7 : 8} className="py-10 text-center text-muted-foreground">
                      No clients match.
                    </TableCell>
                  </TableRow>
                )}
                {list.map((c) => (
                  <TableRow key={c.email}>
                    <TableCell className="pl-6">
                      <Link
                        href={`${BASE}/${encodeURIComponent(c.email)}`}
                        className="font-medium hover:underline"
                      >
                        {c.name}
                      </Link>
                      <p className="text-xs text-muted-foreground">{c.email}</p>
                      {c.tags.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {c.tags.map((t) => (
                            <TagChip key={t} tag={t} />
                          ))}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{fmtDate(c.firstSeen)}</TableCell>
                    <TableCell className="text-right tabular-nums">{c.calls}</TableCell>
                    <TableCell className="text-right tabular-nums">{c.sessions}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMoney(c.revenueCents)}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {fmtDate(c.lastSession)}
                      {reachingOut && <p className="text-xs text-amber-700 dark:text-amber-400">{quietFor(c, now)}</p>}
                    </TableCell>
                    {!reachingOut && <TableCell className="whitespace-nowrap">{fmtDate(c.nextSession)}</TableCell>}
                    <TableCell className="pr-6">
                      {reachingOut ? (
                        <ReachOutActions email={c.email} />
                      ) : (
                        <Waiver signed={c.waiverSigned} sessions={c.sessions} />
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <TablePagination
            page={page}
            pageSize={PAGE_SIZE}
            total={total}
            basePath={BASE}
            params={pageParams}
          />
        </CardContent>
      </Card>
    </div>
  );
}
