import AdminNav from "@/components/admin/AdminNav";
import { getCurrentAdminRole } from "@/lib/adminAuth";

// Shared chrome for every authenticated admin page — this route group
// excludes /admin/login (a sibling outside it), so the nav never renders
// before sign-in. proxy.ts's matcher is path-based, unaffected by the
// route group (route groups don't appear in the URL).
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const role = await getCurrentAdminRole();
  return (
    <div className="min-h-screen">
      <AdminNav role={role} />
      {children}
    </div>
  );
}
