import Link from "next/link";
import { redirect } from "next/navigation";
import { getAllBlocks } from "@/lib/pageBlocks";
import { BLOCK_REGISTRY } from "@/lib/blockRegistry";
import { getCurrentAdminRole } from "@/lib/adminAuth";
import SortableBlockList from "@/components/admin/content/SortableBlockList";
import AddBlockButton from "@/components/admin/content/AddBlockButton";

export const dynamic = "force-dynamic";

export default async function AdminContentPage() {
  const [blocks, role] = await Promise.all([getAllBlocks(), getCurrentAdminRole()]);
  // Content editing is agency-only — client role never reaches this section,
  // by direct URL or otherwise.
  if (role !== "agency") redirect("/admin");

  const listItems = blocks.map((b) => ({
    id: b.id,
    label: BLOCK_REGISTRY[b.blockType]?.label ?? b.blockType,
    visible: b.visible,
  }));

  return (
    <div className="mx-auto max-w-3xl p-4 md:p-6">
      <h1 className="text-2xl font-semibold tracking-tight text-text-primary">
        Homepage content
      </h1>
      <p className="mt-2 font-body text-sm text-text-muted">
        Drag to reorder, hide, or edit each block. Changes appear on the live site immediately —
        no redeploy needed.
      </p>

      <div className="mt-10">
        <SortableBlockList
          key={listItems.map((b) => `${b.id}:${b.visible}`).join(",")}
          initialBlocks={listItems}
          isAgency={role === "agency"}
        />
      </div>

      {role === "agency" && (
        <div className="mt-6">
          <AddBlockButton />
        </div>
      )}

      <div className="admin-card mt-6 flex items-center justify-between px-5 py-4">
        <p className="font-body text-text-primary">Pricing &amp; session config</p>
        <Link href="/admin/content/pricing_config" className="font-body text-sm text-primary underline underline-offset-4">
          Edit →
        </Link>
      </div>

      <div className="admin-card mt-3 flex items-center justify-between px-5 py-4">
        <p className="font-body text-text-primary">Pre-session questionnaire</p>
        <Link href="/admin/content/questionnaire" className="font-body text-sm text-primary underline underline-offset-4">
          Edit →
        </Link>
      </div>
    </div>
  );
}
