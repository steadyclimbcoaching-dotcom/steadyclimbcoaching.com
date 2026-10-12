"use client";

import { usePathname } from "next/navigation";

// Renders its children on public pages only — lets the root layout carry
// site-wide chrome (the footer) without it showing up inside the admin.
export default function PublicOnly({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return pathname.startsWith("/admin") ? null : <>{children}</>;
}
