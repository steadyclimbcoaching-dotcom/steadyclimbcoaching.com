"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export interface FilterDef {
  param: string;
  label: string;
  allLabel?: string; // what "no filter" means for this dropdown (default "All <label>")
  options: { value: string; label: string }[];
}

const ALL = "all";

// Search box + dropdown filters for a server-rendered table. State lives
// in the URL (?q=&status=&page=), so a filtered view can be bookmarked and
// the server does the filtering; any change resets to page 1.
export default function TableFilters({ placeholder, filters = [] }: { placeholder: string; filters?: FilterDef[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");

  function update(next: Record<string, string | null>) {
    const sp = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) {
      if (v && v !== ALL) sp.set(k, v);
      else sp.delete(k);
    }
    sp.delete("page");
    router.replace(`${pathname}${sp.size ? `?${sp}` : ""}`);
  }

  // Debounced so each keystroke doesn't trigger a server round-trip.
  useEffect(() => {
    if (q === (params.get("q") ?? "")) return;
    const t = setTimeout(() => update({ q: q.trim() || null }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative w-full sm:w-72">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          className="pl-8"
        />
      </div>
      {filters.map((f) => {
        const current = params.get(f.param) ?? ALL;
        const allText = f.allLabel ?? `All ${f.label.toLowerCase()}`;
        return (
          <Select key={f.param} value={current} onValueChange={(v) => update({ [f.param]: v })}>
            <SelectTrigger className="w-full sm:w-44" aria-label={f.label}>
              <SelectValue>{f.options.find((o) => o.value === current)?.label ?? allText}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{allText}</SelectItem>
              {f.options.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        );
      })}
    </div>
  );
}
