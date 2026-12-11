import { cookies } from "next/headers";
import AdminSidebar from "@/components/admin/AdminSidebar";
import AdminHeader from "@/components/admin/AdminHeader";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { getCurrentAdminRole } from "@/lib/adminAuth";

// Shared chrome for every authenticated admin page — this route group
// excludes /admin/login (a sibling outside it), so the nav never renders
// before sign-in. proxy.ts's matcher is path-based, unaffected by the
// route group (route groups don't appear in the URL).
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [role, cookieStore] = await Promise.all([getCurrentAdminRole(), cookies()]);
  // Remember a collapsed sidebar across reloads without a flash of the open one.
  const defaultOpen = cookieStore.get("sidebar_state")?.value !== "false";

  return (
    <TooltipProvider delayDuration={0}>
      <SidebarProvider defaultOpen={defaultOpen}>
        <AdminSidebar role={role} />
        {/* min-w-0: as a flex child the content column would otherwise grow
            to its widest table instead of letting that table scroll. */}
        <SidebarInset className="min-w-0">
          <AdminHeader role={role} />
          <div className="flex-1">{children}</div>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}
