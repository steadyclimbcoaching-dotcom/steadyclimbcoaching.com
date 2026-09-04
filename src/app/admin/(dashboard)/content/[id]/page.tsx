import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getBlockById } from "@/lib/pageBlocks";
import { BLOCK_REGISTRY } from "@/lib/blockRegistry";
import { getCurrentAdminRole } from "@/lib/adminAuth";
import SectionEditor from "@/components/admin/content/SectionEditor";

export const dynamic = "force-dynamic";

export default async function EditBlockPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const idNum = Number(id);
  if (!Number.isInteger(idNum)) notFound();

  const [block, role] = await Promise.all([getBlockById(idNum), getCurrentAdminRole()]);
  // Content editing is agency-only — client role never reaches this section,
  // by direct URL or otherwise.
  if (role !== "agency") redirect("/admin");
  if (!block) notFound();

  const def = BLOCK_REGISTRY[block.blockType];
  if (!def) notFound();

  return (
    <div className="mx-auto max-w-2xl px-6 py-16">
      <Link href="/admin/content" className="font-body text-sm text-accent underline underline-offset-4">
        ← Back to homepage content
      </Link>

      <h1 className="mt-4 font-display text-3xl font-extrabold text-text-primary">
        {def.label}
      </h1>

      <div className="admin-card mt-8 p-6">
        <SectionEditor
          blockId={block.id}
          schema={def.schema}
          initialContent={block.content as Record<string, unknown>}
          defaultContent={def.defaultContent}
          variants={def.variants}
          currentVariant={block.variant}
          isAgency={role === "agency"}
        />
      </div>
    </div>
  );
}
