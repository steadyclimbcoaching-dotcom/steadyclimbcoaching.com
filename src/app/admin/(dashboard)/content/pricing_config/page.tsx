import Link from "next/link";
import { redirect } from "next/navigation";
import { getSectionContent } from "@/lib/sectionContent";
import { PRICING_CONFIG_SCHEMA, DEFAULT_PRICING_CONFIG_CONTENT } from "@/lib/adminSectionSchemas";
import { getCurrentAdminRole } from "@/lib/adminAuth";
import SectionEditor from "@/components/admin/content/SectionEditor";

export const dynamic = "force-dynamic";

export default async function PricingConfigPage() {
  const role = await getCurrentAdminRole();
  // Content editing is agency-only — client role never reaches this section,
  // by direct URL or otherwise.
  if (role !== "agency") redirect("/admin");

  const { content } = await getSectionContent("pricing_config", DEFAULT_PRICING_CONFIG_CONTENT);

  return (
    <div className="mx-auto max-w-2xl p-4 md:p-6">
      <Link href="/admin/content" className="font-body text-sm text-primary underline underline-offset-4">
        ← Back to homepage content
      </Link>

      <h1 className="mt-4 text-2xl font-semibold tracking-tight text-text-primary">
        Pricing &amp; Session Config
      </h1>

      <div className="admin-card mt-8 p-6">
        <SectionEditor
          sectionKey="pricing_config"
          schema={PRICING_CONFIG_SCHEMA}
          initialContent={content as unknown as Record<string, unknown>}
          defaultContent={DEFAULT_PRICING_CONFIG_CONTENT}
          isAgency={false}
        />
      </div>
    </div>
  );
}
