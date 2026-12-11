"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Bell, CheckCircle2, MailWarning, Undo2, Wallet, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface Item {
  kind: "email_failed" | "refund_owed" | "unpaid";
  key: string;
  title: string;
  detail: string;
  href: string;
  at: string;
}

const KIND: Record<Item["kind"], { icon: LucideIcon; tone: string }> = {
  email_failed: { icon: MailWarning, tone: "bg-destructive/10 text-destructive" },
  refund_owed: { icon: Undo2, tone: "bg-amber-500/15 text-amber-700 dark:text-amber-400" },
  unpaid: { icon: Wallet, tone: "bg-amber-500/15 text-amber-700 dark:text-amber-400" },
};

function ago(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (mins < 60) return mins <= 1 ? "just now" : `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
}

const REFRESH_MS = 60_000;

/**
 * The bell in the admin header: emails that didn't send, payments to
 * refund, sessions not paid for. Checked on every page change, when the
 * tab comes back into view, once a minute, and when it's opened.
 */
export default function NotificationBell() {
  const pathname = usePathname();
  const [items, setItems] = useState<Item[] | null>(null);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/attention", { cache: "no-store" });
      if (res.ok) setItems(((await res.json()) as { items: Item[] }).items);
    } catch {
      // Offline or signed out: keep what's shown.
    }
  }, []);

  useEffect(() => {
    // Async: the state update happens after the fetch, not during the effect.
    const first = setTimeout(load, 0);
    const timer = setInterval(() => document.visibilityState === "visible" && load(), REFRESH_MS);
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load, pathname]);

  const count = items?.length ?? 0;
  const label = count === 0 ? "Notifications: nothing needs attention" : `Notifications: ${count} need${count === 1 ? "s" : ""} attention`;

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) load();
      }}
    >
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative size-8" aria-label={label}>
          <Bell />
          {count > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] leading-none font-semibold text-white tabular-nums">
              {count > 9 ? "9+" : count}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(22rem,calc(100vw-2rem))] p-0">
        <div className="border-b px-4 py-3">
          <p className="text-sm font-semibold">Needs attention</p>
          <p className="text-xs text-muted-foreground">
            {count === 0 ? "Nothing right now." : `${count} thing${count === 1 ? "" : "s"} to sort out`}
          </p>
        </div>
        {count === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-8 text-center text-sm text-muted-foreground">
            <CheckCircle2 className="size-6 text-emerald-600 dark:text-emerald-400" />
            All clear: every email went out, and nothing&apos;s waiting on a refund or payment.
          </div>
        ) : (
          <ul className="max-h-[60vh] divide-y overflow-y-auto">
            {items!.map((item) => {
              const { icon: Icon, tone } = KIND[item.kind];
              return (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="flex gap-3 px-4 py-3 text-sm transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none"
                  >
                    <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full", tone)}>
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{item.title}</span>
                      <span className="block text-xs break-words text-muted-foreground">{item.detail}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">{ago(item.at)}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
