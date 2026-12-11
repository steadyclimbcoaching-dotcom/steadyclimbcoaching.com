"use client";

import Link from "next/link";
import { Fragment } from "react";
import { usePathname } from "next/navigation";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { CalendarX2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import ThemeCustomizer from "@/components/admin/ThemeCustomizer";
import CopyBookingLinkButton from "@/components/admin/CopyBookingLinkButton";
import AdminSearch from "@/components/admin/AdminSearch";
import NotificationBell from "@/components/admin/NotificationBell";
import type { AdminRole } from "@/lib/adminAuth";

const SEGMENT_LABELS: Record<string, string> = {
  bookings: "Bookings",
  payments: "Payments",
  clients: "Clients",
  questionnaires: "Questionnaires",
  insights: "Insights",
  availability: "Availability",
  content: "Content",
  pricing_config: "Pricing",
  settings: "Settings",
  edit: "Edit questions",
};

function crumbsFor(pathname: string) {
  const segments = pathname.replace(/^\/admin\/?/, "").split("/").filter(Boolean);
  const crumbs = [{ href: "/admin", label: "Dashboard" }];
  let href = "/admin";
  for (const seg of segments) {
    href += `/${seg}`;
    // Numeric ids read as "Edit block"; a client page segment is their email.
    const decoded = decodeURIComponent(seg);
    crumbs.push({ href, label: SEGMENT_LABELS[seg] ?? (/^\d+$/.test(seg) ? "Edit block" : decoded) });
  }
  return crumbs;
}

export default function AdminHeader({ role }: { role: AdminRole | null }) {
  const crumbs = crumbsFor(usePathname());

  return (
    <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="mr-2 data-[orientation=vertical]:h-4" />
      {/* Phones show only the current page, on one line: the full trail wrapped
          onto two or three lines and spilled out of the header. Each page has
          its own heading (and a back link where it's nested). */}
      <Breadcrumb className="min-w-0">
        <BreadcrumbList className="flex-nowrap">
          {crumbs.map((c, i) => {
            const last = i === crumbs.length - 1;
            return (
              <Fragment key={c.href}>
                {i > 0 && <BreadcrumbSeparator className="hidden md:block" />}
                <BreadcrumbItem className={last ? "min-w-0" : "hidden md:inline-flex"}>
                  {last ? (
                    <BreadcrumbPage className="truncate">{c.label}</BreadcrumbPage>
                  ) : (
                    <BreadcrumbLink asChild>
                      <Link href={c.href} className="whitespace-nowrap">
                        {c.label}
                      </Link>
                    </BreadcrumbLink>
                  )}
                </BreadcrumbItem>
              </Fragment>
            );
          })}
        </BreadcrumbList>
      </Breadcrumb>
      {/* Quick actions Richard would otherwise dig for. Icons only on phones. */}
      <div className="ml-auto flex shrink-0 items-center gap-1">
        <div className="mr-1">
          <AdminSearch role={role} />
        </div>
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/availability#blocked-dates" aria-label="Block a date">
            <CalendarX2 />
            <span className="hidden xl:inline">Block a date</span>
          </Link>
        </Button>
        <CopyBookingLinkButton />
        <NotificationBell />
        <ThemeCustomizer />
      </div>
    </header>
  );
}
