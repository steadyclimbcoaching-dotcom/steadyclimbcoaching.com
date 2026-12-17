"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarCheck,
  ChartColumn,
  CalendarClock,
  ChevronsUpDown,
  ClipboardList,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  PanelsTopLeft,
  Settings,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { AdminRole } from "@/lib/adminAuth";
import { BRAND } from "@/lib/brand";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  agencyOnly?: boolean;
}

export const ADMIN_NAV: { label: string; items: NavItem[] }[] = [
  {
    label: "Overview",
    items: [
      { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
      { href: "/admin/insights", label: "Insights", icon: ChartColumn },
    ],
  },
  {
    label: "Clients",
    items: [
      { href: "/admin/bookings", label: "Bookings", icon: CalendarCheck },
      { href: "/admin/availability", label: "Availability", icon: CalendarClock },
      { href: "/admin/payments", label: "Payments", icon: Wallet },
      { href: "/admin/clients", label: "Clients", icon: Users },
      { href: "/admin/questionnaires", label: "Questionnaires", icon: ClipboardList },
    ],
  },
  {
    label: "Website",
    items: [
      // Content editing is agency-only — never rendered for the client
      // role (the client e2e test asserts there's no "Content" link).
      { href: "/admin/content", label: "Content", icon: PanelsTopLeft, agencyOnly: true },
      { href: "/admin/settings", label: "Settings", icon: Settings, agencyOnly: true },
    ],
  },
];

function isActive(pathname: string, href: string) {
  // Sub-pages (e.g. /admin/content/12) keep their section highlighted.
  return href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
}

export default function AdminSidebar({ role }: { role: AdminRole | null }) {
  const pathname = usePathname();
  const router = useRouter();

  async function signOut() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  }

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href="/admin">
                <span className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-xs font-bold text-sidebar-primary-foreground">
                  {BRAND.initials}
                </span>
                <span className="grid flex-1 text-left leading-tight">
                  <span className="truncate text-sm font-semibold">{BRAND.name}</span>
                  <span className="truncate text-xs text-muted-foreground">Training admin</span>
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {ADMIN_NAV.map((group) => {
          const items = group.items.filter((i) => !i.agencyOnly || role === "agency");
          if (items.length === 0) return null;
          return (
            <SidebarGroup key={group.label}>
              <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {items.map((item) => (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton asChild isActive={isActive(pathname, item.href)} tooltip={item.label}>
                        <Link href={item.href}>
                          <item.icon />
                          <span>{item.label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                  {group.label === "Website" && (
                    <SidebarMenuItem>
                      <SidebarMenuButton asChild tooltip="View site">
                        <a href="/" target="_blank" rel="noreferrer">
                          <ExternalLink />
                          <span>View site</span>
                        </a>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          );
        })}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton size="lg">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-muted text-xs font-semibold">
                    {role === "agency" ? "AG" : BRAND.founder.split(" ").map((w) => w[0]).join("").slice(0, 2)}
                  </span>
                  <span className="grid flex-1 text-left leading-tight">
                    <span className="truncate text-sm font-medium">
                      {role === "agency" ? "Agency" : BRAND.ownerFirstName}
                    </span>
                    <span className="truncate text-xs text-muted-foreground capitalize">
                      {role ?? "signed out"} access
                    </span>
                  </span>
                  <ChevronsUpDown className="ml-auto size-4" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="start" className="w-56">
                <DropdownMenuLabel className="text-xs text-muted-foreground">
                  Signed in as {role ?? "unknown"}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={signOut}>
                  <LogOut />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
