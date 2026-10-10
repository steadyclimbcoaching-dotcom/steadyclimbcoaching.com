import Link from "next/link";
import { sql, type SQL } from "drizzle-orm";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import PageHeading from "@/components/admin/PageHeading";
import TableFilters from "@/components/admin/TableFilters";
import TablePagination, { parsePage } from "@/components/admin/TablePagination";
import CopyLinkButton from "@/components/admin/CopyLinkButton";
import { EarlierVersions, QuestionnaireAnswers, formatQuestionnaireDate } from "@/components/admin/QuestionnaireAnswers";
import { db } from "@/lib/db";
import { likePattern } from "@/lib/adminQuery";
import { getQuestionnaireConfig, rootIdOf, versionsOf } from "@/lib/questionnaireStore";
import { questionnaireEditPath } from "@/lib/questionnaireToken";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 15;
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

// The trainer's prep material before a session. One entry per submitted
// questionnaire showing its CURRENT answers; client edits appear as
// collapsed earlier versions underneath (never overwritten).
export default async function QuestionnairesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; waiver?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const page = parsePage(sp.page);

  // Filters apply to each chain's latest version.
  const filters: SQL[] = [sql`true`];
  if (sp.q) {
    const p = likePattern(sp.q);
    filters.push(sql`(client_name ilike ${p} or client_email ilike ${p})`);
  }
  if (sp.waiver === "signed") filters.push(sql`waiver_signed_at is not null`);
  if (sp.waiver === "unsigned") filters.push(sql`waiver_signed_at is null`);
  const where = sql.join(filters, sql` and `);
  const latest = sql`
    select distinct on (coalesce(root_response_id, id)) coalesce(root_response_id, id) as root, created_at, client_name, client_email, waiver_signed_at
    from questionnaire_responses
    order by coalesce(root_response_id, id), created_at desc, id desc`;

  const [rootsPage, totals, config] = await Promise.all([
    db.execute(sql`select root from (${latest}) l where ${where} order by created_at desc limit ${PAGE_SIZE} offset ${(page - 1) * PAGE_SIZE}`) as unknown as Promise<{ root: string }[]>,
    db.execute(sql`select count(*) as n from (${latest}) l where ${where}`) as unknown as Promise<{ n: string }[]>,
    getQuestionnaireConfig(),
  ]);
  const roots = rootsPage.map((r) => Number(r.root));
  const versions = await versionsOf(roots);
  const chains = roots
    .map((root) => versions.filter((v) => rootIdOf(v) === root))
    .filter((c) => c.length > 0);

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 p-4 md:p-6">
      <PageHeading title="Questionnaires" description="Pre-session answers and liability waivers.">
        <Link href="/admin/content/questionnaire" className="text-sm text-primary underline underline-offset-4">
          Edit questions
        </Link>
      </PageHeading>

      <Card className="gap-4">
        <CardHeader>
          <TableFilters
            placeholder="Search name or email"
            filters={[
              {
                param: "waiver",
                label: "Waivers",
                options: [
                  { value: "signed", label: "Waiver signed" },
                  { value: "unsigned", label: "Waiver not signed" },
                ],
              },
            ]}
          />
        </CardHeader>
        <CardContent className="px-0">
          <ul className="divide-y border-t">
            {chains.length === 0 && (
              <li className="px-6 py-10 text-center text-sm text-muted-foreground">No submissions match.</li>
            )}
            {chains.map((chain) => {
              const q = chain[0];
              return (
                <li key={q.id} className="px-6 py-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <Link
                        href={`/admin/clients/${encodeURIComponent(q.clientEmail.toLowerCase())}`}
                        className="font-medium hover:underline"
                      >
                        {q.clientName}
                      </Link>
                      <p className="text-xs text-muted-foreground">{q.clientEmail}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span>
                        {chain.length > 1 ? "Updated" : "Submitted"} {formatQuestionnaireDate(q.createdAt)}
                      </span>
                      {q.waiverSignedAt ? (
                        <Badge variant="outline" className="border-primary/40 bg-primary/10 text-primary">
                          Waiver signed
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="border-destructive/40 text-destructive">
                          Waiver not signed
                        </Badge>
                      )}
                      <CopyLinkButton url={`${SITE_URL}${questionnaireEditPath(rootIdOf(q), q.clientEmail)}`} label="Copy edit link" />
                    </div>
                  </div>
                  <div className="mt-3">
                    <QuestionnaireAnswers row={q} config={config} />
                  </div>
                  <EarlierVersions versions={chain.slice(1)} config={config} />
                </li>
              );
            })}
          </ul>
          <TablePagination
            page={page}
            pageSize={PAGE_SIZE}
            total={Number(totals[0]?.n ?? 0)}
            basePath="/admin/questionnaires"
            params={{ q: sp.q, waiver: sp.waiver }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
