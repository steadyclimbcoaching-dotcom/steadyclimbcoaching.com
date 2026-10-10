"use client";

import { createContext, useContext, useEffect, useState } from "react";
import {
  ADMIN_MODE_COOKIE,
  ADMIN_THEME_COOKIE,
  type AdminMode,
  type AdminThemeKey,
} from "@/lib/adminTheme";

interface AdminThemeContextValue {
  theme: AdminThemeKey;
  mode: AdminMode;
  setTheme: (theme: AdminThemeKey) => void;
  setMode: (mode: AdminMode) => void;
}

const AdminThemeContext = createContext<AdminThemeContextValue | null>(null);

export function useAdminTheme() {
  const ctx = useContext(AdminThemeContext);
  if (!ctx) throw new Error("useAdminTheme must be used inside AdminThemeProvider");
  return ctx;
}

function persist(name: string, value: string) {
  // A year; path-scoped to the admin so it never rides along on public requests.
  document.cookie = `${name}=${value}; path=/admin; max-age=31536000; samesite=lax`;
}

// Renders the themed admin wrapper. The initial values come from cookies
// read on the server, so the first paint is already correct. The same
// attributes are mirrored onto <html> because Radix portals (dropdowns,
// selects, the mobile sidebar sheet) render into <body>, outside this
// wrapper. They're removed again on unmount so a client-side navigation
// back to the public site doesn't inherit the admin theme.
export default function AdminThemeProvider({
  initialTheme,
  initialMode,
  fontClassName,
  children,
}: {
  initialTheme: AdminThemeKey;
  initialMode: AdminMode;
  fontClassName: string;
  children: React.ReactNode;
}) {
  const [theme, setThemeState] = useState(initialTheme);
  const [mode, setModeState] = useState(initialMode);

  useEffect(() => {
    const html = document.documentElement;
    html.setAttribute("data-admin-theme", theme);
    html.setAttribute("data-admin-mode", mode);
    const fontClasses = fontClassName.split(" ").filter(Boolean);
    html.classList.add(...fontClasses);
    return () => {
      html.removeAttribute("data-admin-theme");
      html.removeAttribute("data-admin-mode");
      html.classList.remove(...fontClasses);
    };
  }, [theme, mode, fontClassName]);

  const value: AdminThemeContextValue = {
    theme,
    mode,
    setTheme: (next) => {
      setThemeState(next);
      persist(ADMIN_THEME_COOKIE, next);
    },
    setMode: (next) => {
      setModeState(next);
      persist(ADMIN_MODE_COOKIE, next);
    },
  };

  return (
    <AdminThemeContext.Provider value={value}>
      <div
        data-admin-theme={theme}
        data-admin-mode={mode}
        className={`${fontClassName} min-h-screen bg-background text-foreground antialiased`}
      >
        {children}
      </div>
    </AdminThemeContext.Provider>
  );
}
