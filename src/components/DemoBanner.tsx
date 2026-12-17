"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { IS_DEMO } from "@/lib/brand";

/**
 * A small tag in the corner of every page of the public demo saying what it
 * is. Fixed, so it never fights the site header or the admin sidebar;
 * dismissible, so it never hides anything for good.
 */
export default function DemoBanner() {
  const pathname = usePathname();
  const [hidden, setHidden] = useState(false);
  if (!IS_DEMO || hidden) return null;
  const inAdmin = pathname.startsWith("/admin");
  return (
    <div
      role="note"
      className="fixed right-4 bottom-4 z-[60] flex max-w-xs items-start gap-2 rounded-lg bg-amber-300 px-4 py-3 font-sans text-xs leading-relaxed text-black shadow-lg sm:max-w-sm sm:text-sm"
    >
      <p>
        <strong>Demo site.</strong> A made-up trainer with sample data: no real payments, no emails sent.{" "}
        {inAdmin ? (
          "Site content and settings are locked; the rest resets every day."
        ) : (
          <Link href="/admin/login" className="font-semibold underline underline-offset-2">
            See the admin &rarr;
          </Link>
        )}
      </p>
      <button
        type="button"
        onClick={() => setHidden(true)}
        aria-label="Hide the demo note"
        className="-mt-1 -mr-2 shrink-0 rounded p-1 hover:bg-black/10"
      >
        <X className="size-4" />
      </button>
    </div>
  );
}
