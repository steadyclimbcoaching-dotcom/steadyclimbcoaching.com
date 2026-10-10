"use client";

import { Check, Monitor, Moon, Palette, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAdminTheme } from "@/components/admin/AdminThemeProvider";
import { ADMIN_THEMES, type AdminMode } from "@/lib/adminTheme";
import { cn } from "@/lib/utils";

const MODES: { key: AdminMode; label: string; icon: typeof Sun }[] = [
  { key: "light", label: "Light", icon: Sun },
  { key: "dark", label: "Dark", icon: Moon },
  { key: "system", label: "System", icon: Monitor },
];

export default function ThemeCustomizer() {
  const { theme, mode, setTheme, setMode } = useAdminTheme();

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Theme settings">
          <Palette />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72">
        <p className="text-sm font-semibold">Appearance</p>
        <p className="text-xs text-muted-foreground">Saved on this device.</p>

        <p className="mt-4 mb-2 text-xs font-medium text-muted-foreground">Theme</p>
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Theme">
          {ADMIN_THEMES.map((t) => (
            <button
              key={t.key}
              type="button"
              role="radio"
              aria-checked={theme === t.key}
              onClick={() => setTheme(t.key)}
              className={cn(
                "flex items-center gap-2 rounded-md border px-3 py-2 text-left text-sm transition-colors hover:bg-accent",
                theme === t.key && "border-primary ring-1 ring-primary",
              )}
            >
              <span className="size-3.5 shrink-0 rounded-full" style={{ background: t.swatch }} />
              <span className="flex-1">{t.label}</span>
              {theme === t.key && <Check className="size-3.5" />}
            </button>
          ))}
        </div>

        <p className="mt-4 mb-2 text-xs font-medium text-muted-foreground">Mode</p>
        <div className="grid grid-cols-3 gap-1 rounded-md border p-1" role="radiogroup" aria-label="Color mode">
          {MODES.map((m) => (
            <button
              key={m.key}
              type="button"
              role="radio"
              aria-checked={mode === m.key}
              onClick={() => setMode(m.key)}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-sm px-2 py-1.5 text-xs transition-colors hover:bg-accent",
                mode === m.key && "bg-primary text-primary-foreground hover:bg-primary",
              )}
            >
              <m.icon className="size-3.5" />
              {m.label}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
