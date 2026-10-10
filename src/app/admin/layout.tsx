import { cookies } from "next/headers";
import { Geist, Geist_Mono } from "next/font/google";
import AdminThemeProvider from "@/components/admin/AdminThemeProvider";
import {
  ADMIN_MODE_COOKIE,
  ADMIN_THEME_COOKIE,
  parseAdminMode,
  parseAdminTheme,
} from "@/lib/adminTheme";

// The admin is a separate design surface from the public site (its own
// theme presets, Geist as the UI font) — loaded only under /admin, so the
// public pages never download it.
const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export default async function AdminRootLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  return (
    <AdminThemeProvider
      initialTheme={parseAdminTheme(cookieStore.get(ADMIN_THEME_COOKIE)?.value)}
      initialMode={parseAdminMode(cookieStore.get(ADMIN_MODE_COOKIE)?.value)}
      fontClassName={`${geistSans.variable} ${geistMono.variable}`}
    >
      {children}
    </AdminThemeProvider>
  );
}
