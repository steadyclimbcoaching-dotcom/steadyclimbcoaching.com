// Admin-only appearance settings (see src/app/admin-theme.css). Plain
// module — imported by both the server layout (to read the cookies and
// render the right attributes on first paint) and the client provider.

export const ADMIN_THEMES = [
  { key: "default", label: "Default", swatch: "oklch(0.205 0 0)" },
  { key: "nature", label: "Nature", swatch: "oklch(0.52 0.13 144.33)" },
  { key: "minimal", label: "Minimal", swatch: "oklch(0.565 0.19 259.76)" },
  { key: "business", label: "Business", swatch: "oklch(0.48 0.2 260.48)" },
] as const;

export const ADMIN_MODES = ["light", "dark", "system"] as const;

export type AdminThemeKey = (typeof ADMIN_THEMES)[number]["key"];
export type AdminMode = (typeof ADMIN_MODES)[number];

export const ADMIN_THEME_COOKIE = "admin_theme";
export const ADMIN_MODE_COOKIE = "admin_mode";

export function parseAdminTheme(value: string | undefined): AdminThemeKey {
  return ADMIN_THEMES.some((t) => t.key === value) ? (value as AdminThemeKey) : "default";
}

export function parseAdminMode(value: string | undefined): AdminMode {
  return (ADMIN_MODES as readonly string[]).includes(value ?? "") ? (value as AdminMode) : "system";
}
