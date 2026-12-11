"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { CalendarDays, CalendarX2, CornerDownLeft, Search, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ADMIN_NAV } from "@/components/admin/AdminSidebar";
import type { AdminRole } from "@/lib/adminAuth";
import { cn } from "@/lib/utils";

interface ClientResult {
  email: string;
  name: string;
  nextSession: string | null;
  bookings: number;
}

type Item =
  | { kind: "client"; key: string; href: string; client: ClientResult }
  | { kind: "page"; key: string; href: string; label: string; icon: LucideIcon };

function initials(name: string) {
  const parts = name.replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}

const noSubscribe = () => () => {};

const clientHref = (email: string) => `/admin/clients/${encodeURIComponent(email)}`;

/**
 * The header search (⌘K, Ctrl K or "/"): jump to a client by name or email,
 * or to any admin page.
 */
export default function AdminSearch({ role }: { role: AdminRole | null }) {
  const router = useRouter();
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  // Results remember which search they answer, so a slower earlier answer
  // (or the last one, while the next is loading) is never shown or picked.
  const [results, setResults] = useState<{ term: string; clients: ClientResult[] }>({ term: "", clients: [] });
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState(0);
  // ⌘K on Apple devices, Ctrl K elsewhere; the server renders Ctrl K.
  const mac = useSyncExternalStore(
    noSubscribe,
    () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent),
    () => false,
  );
  const listRef = useRef<HTMLDivElement>(null);

  const pages = useMemo(
    () => [
      ...ADMIN_NAV.flatMap((g) => g.items)
        .filter((i) => !i.agencyOnly || role === "agency")
        .map((i) => ({ href: i.href, label: i.label, icon: i.icon })),
      { href: "/admin/bookings?view=calendar", label: "Calendar", icon: CalendarDays },
      { href: "/admin/availability#blocked-dates", label: "Block a date", icon: CalendarX2 },
    ],
    [role],
  );

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
        return;
      }
      // "/" opens it unless Richard is typing somewhere.
      const t = e.target as HTMLElement | null;
      const typing = t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));
      if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setOpen(true);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Clients, as Richard types: a short pause first, and only the latest
  // request's answer counts.
  const term = q.trim();
  useEffect(() => {
    if (!term) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setFailed(false);
      try {
        const res = await fetch(`/api/admin/search?q=${encodeURIComponent(term)}`, { signal: controller.signal });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as { clients: ClientResult[] };
        setResults({ term, clients: data.clients });
        setActive(0);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setResults({ term, clients: [] });
          setFailed(true);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 150);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term]);

  const shownClients = term && results.term === term ? results.clients : [];
  const shownPages = term ? pages.filter((p) => p.label.toLowerCase().includes(term.toLowerCase())) : pages;
  const items: Item[] = [
    ...shownClients.map((c) => ({ kind: "client" as const, key: `c:${c.email}`, href: clientHref(c.email), client: c })),
    ...shownPages.map((p) => ({ kind: "page" as const, key: `p:${p.href}`, ...p })),
  ];
  const activeIndex = Math.min(active, Math.max(0, items.length - 1));

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${activeIndex}"]`)?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  function setOpenAndReset(o: boolean) {
    setOpen(o);
    if (!o) {
      setQ("");
      setResults({ term: "", clients: [] });
      setActive(0);
      setFailed(false);
    }
  }

  function go(item: Item | undefined) {
    if (!item) return;
    setOpenAndReset(false);
    router.push(item.href);
  }

  function onInputKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((activeIndex + 1) % Math.max(1, items.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((activeIndex - 1 + items.length) % Math.max(1, items.length));
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(items[activeIndex]);
    }
  }

  const optionId = (i: number) => `${listId}-opt-${i}`;
  const row = (item: Item, i: number) => (
    <div
      key={item.key}
      id={optionId(i)}
      role="option"
      aria-selected={i === activeIndex}
      data-index={i}
      onMouseMove={() => setActive(i)}
      onClick={() => go(item)}
      className={cn(
        "flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 text-sm",
        i === activeIndex && "bg-accent text-accent-foreground",
      )}
    >
      {item.kind === "client" ? (
        <>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
            {initials(item.client.name)}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">{item.client.name}</span>
            <span className="block truncate text-xs text-muted-foreground">{item.client.email}</span>
          </span>
          <span className="hidden shrink-0 text-right text-xs text-muted-foreground sm:block">
            {item.client.nextSession
              ? `Next: ${item.client.nextSession}`
              : item.client.bookings > 0
                ? `${item.client.bookings} booking${item.client.bookings === 1 ? "" : "s"}`
                : "No bookings"}
          </span>
        </>
      ) : (
        <>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md border text-muted-foreground">
            <item.icon className="size-4" />
          </span>
          <span className="flex-1 truncate">{item.label}</span>
        </>
      )}
      {i === activeIndex && <CornerDownLeft className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />}
    </div>
  );

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={setOpenAndReset}
    >
      <DialogPrimitive.Trigger asChild>
        <Button
          variant="outline"
          size="sm"
          aria-label="Search clients and pages"
          className="size-8 p-0 text-muted-foreground lg:h-8 lg:w-64 lg:justify-start lg:gap-2 lg:px-2.5 xl:w-72"
        >
          <Search />
          <span className="hidden flex-1 text-left font-normal lg:inline">Search clients…</span>
          <kbd className="pointer-events-none hidden rounded border bg-muted px-1.5 font-mono text-[10px] font-medium lg:inline">
            {mac ? "⌘K" : "Ctrl K"}
          </kbd>
        </Button>
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/40 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          className="fixed top-[12vh] left-1/2 z-50 flex max-h-[70vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 flex-col overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-lg data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0"
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement).querySelector("input")?.focus();
          }}
        >
          <DialogPrimitive.Title className="sr-only">Search</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            Find a client by name or email, or go to a page. Use the arrow keys and Enter.
          </DialogPrimitive.Description>
          <div className="flex items-center gap-2 border-b px-3">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setActive(0);
              }}
              onKeyDown={onInputKey}
              placeholder="Search clients by name or email…"
              className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              role="combobox"
              aria-expanded="true"
              aria-controls={listId}
              aria-activedescendant={items.length ? optionId(activeIndex) : undefined}
              autoComplete="off"
              spellCheck={false}
            />
            <kbd className="hidden rounded border bg-muted px-1.5 font-mono text-[10px] text-muted-foreground sm:inline">
              Esc
            </kbd>
          </div>

          <div ref={listRef} id={listId} role="listbox" aria-label="Results" className="overflow-y-auto p-2">
            {term && (
              <>
                <p className="px-2 pt-1 pb-1.5 text-xs font-medium text-muted-foreground">Clients</p>
                {shownClients.map((c, i) => row(items[i], i))}
                {shownClients.length === 0 && (
                  <p className="px-2 pb-2 text-sm text-muted-foreground">
                    {loading || results.term !== term ? "Searching…" : failed ? "Search didn't work. Try again." : `No clients match “${term}”.`}
                  </p>
                )}
              </>
            )}
            {shownPages.length > 0 && (
              <>
                <p className={cn("px-2 pb-1.5 text-xs font-medium text-muted-foreground", term ? "pt-3" : "pt-1")}>
                  {term ? "Pages" : "Go to"}
                </p>
                {shownPages.map((_, j) => row(items[shownClients.length + j], shownClients.length + j))}
              </>
            )}
            {!term && (
              <p className="px-2 pt-3 pb-1 text-xs text-muted-foreground">Type a name or email to find a client.</p>
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
