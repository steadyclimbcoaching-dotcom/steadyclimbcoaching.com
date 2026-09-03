import Link from "next/link";
import { notFound } from "next/navigation";
import { getSectionContent } from "@/lib/sectionContent";
import { SECTION_SCHEMAS, DEFAULT_CONTENT_BY_KEY, SECTION_LABELS } from "@/lib/adminSectionSchemas";
import SectionEditor from "@/components/admin/content/SectionEditor";

export const dynamic = "force-dynamic";

export default async function EditSectionPage({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = await params;
  const schema = SECTION_SCHEMAS[key];
  if (!schema) notFound();

  const { content } = await getSectionContent(key, DEFAULT_CONTENT_BY_KEY[key]);

  return (
    <div className="mx-auto max-w-2xl px-6 py-16">
      <Link href="/admin/content" className="font-body text-sm text-accent underline underline-offset-4">
        ← Back to homepage content
      </Link>

      <h1 className="mt-4 font-display text-3xl font-extrabold text-text-primary">
        {SECTION_LABELS[key] ?? key}
      </h1>

      <div className="admin-card mt-8 p-6">
        <SectionEditor sectionKey={key} schema={schema} initialContent={content as Record<string, unknown>} />
      </div>
    </div>
  );
}
