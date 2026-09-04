"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import AdminLogoutButton from "@/components/AdminLogoutButton";
import type { AdminRole } from "@/lib/adminAuth";

const LINKS = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/content", label: "Content", agencyOnly: true },
  { href: "/admin/availability", label: "Availability" },
];

export default function AdminNav({ role }: { role: AdminRole | null }) {
  const pathname = usePathname();
  const links = LINKS.filter((link) => !link.agencyOnly || role === "agency");

  return (
    <nav className="border-b border-text-muted/15">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 overflow-x-auto px-6">
        <div className="flex items-center gap-8">
          <span className="py-4 font-display text-sm font-bold tracking-wide text-text-muted">
            RP <span className="text-accent">/</span> Admin
          </span>
          {links.map((link) => {
            // Content/availability have their own sub-pages (e.g.
            // /admin/content/hero) — treat any path under a link's own
            // section as "active" for it, not just an exact match.
            const active =
              link.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`relative py-4 font-body text-sm transition-colors ${
                  active
                    ? "text-text-primary"
                    : "text-text-muted hover:text-text-secondary"
                }`}
              >
                {link.label}
                {active && (
                  <span className="absolute inset-x-0 -bottom-px h-0.5 bg-accent" />
                )}
              </Link>
            );
          })}
        </div>
        <AdminLogoutButton />
      </div>
    </nav>
  );
}
