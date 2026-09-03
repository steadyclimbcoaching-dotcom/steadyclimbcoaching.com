import Link from "next/link";
import { db } from "@/lib/db";
import { siteSections } from "@/lib/db/schema";
import { getAllSectionRows, SECTION_DEFS } from "@/lib/sectionContent";
import { DEFAULT_CONTENT_BY_KEY, SECTION_LABELS } from "@/lib/adminSectionSchemas";
import SectionListControls from "@/components/admin/content/SectionListControls";

export const dynamic = "force-dynamic";

// Seeds any section that has no row yet with its real default content, so
// the admin reorder/visibility controls always have a real row to act on
// instead of a "no row yet" edge case — idempotent (onConflictDoNothing),
// safe to run on every page load.
async function seedMissingSections() {
  const existing = await getAllSectionRows();
  const existingKeys = new Set(existing.map((r) => r.key));
  const missing = SECTION_DEFS.filter((d) => !existingKeys.has(d.key));
  if (missing.length === 0) return;

  await db
    .insert(siteSections)
    .values(
      missing.map((d, i) => ({
        key: d.key,
        content: DEFAULT_CONTENT_BY_KEY[d.key],
        visible: true,
        sortOrder: SECTION_DEFS.findIndex((def) => def.key === d.key) + i,
      })),
    )
    .onConflictDoNothing();
}

export default async function AdminContentPage() {
  await seedMissingSections();
  const rows = await getAllSectionRows();
  const rowsByKey = new Map(rows.map((r) => [r.key, r]));
  const ordered = [...SECTION_DEFS].sort(
    (a, b) => (rowsByKey.get(a.key)?.sortOrder ?? 0) - (rowsByKey.get(b.key)?.sortOrder ?? 0),
  );

  return (
    <div className="mx-auto max-w-3xl px-6 py-16">
      <Link href="/admin" className="font-body text-sm text-accent underline underline-offset-4">
        ← Back to admin
      </Link>

      <h1 className="mt-4 font-display text-3xl font-extrabold text-text-primary">
        Homepage content
      </h1>
      <p className="mt-2 font-body text-sm text-text-muted">
        Reorder, hide, or edit each section. Changes appear on the live site immediately — no
        redeploy needed.
      </p>

      <div className="mt-10 flex flex-col divide-y divide-text-muted/20">
        {ordered.map((def, i) => {
          const row = rowsByKey.get(def.key);
          return (
            <div key={def.key} className="flex items-center justify-between py-4">
              <div>
                <p className="font-body text-text-primary">
                  {SECTION_LABELS[def.key] ?? def.label}
                </p>
                <p className="font-body text-xs text-text-muted">
                  {row?.visible === false ? "Hidden" : "Visible"}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <SectionListControls
                  sectionKey={def.key}
                  visible={row?.visible ?? true}
                  canMoveUp={i > 0}
                  canMoveDown={i < ordered.length - 1}
                />
                <Link
                  href={`/admin/content/${def.key}`}
                  className="font-body text-sm text-accent underline underline-offset-4"
                >
                  Edit →
                </Link>
              </div>
            </div>
          );
        })}

        <div className="flex items-center justify-between py-4">
          <p className="font-body text-text-primary">Pricing &amp; session config</p>
          <Link
            href="/admin/content/pricing_config"
            className="font-body text-sm text-accent underline underline-offset-4"
          >
            Edit →
          </Link>
        </div>
      </div>
    </div>
  );
}
