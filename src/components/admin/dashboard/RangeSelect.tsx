"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RANGE_OPTIONS, type RangeKey } from "@/lib/adminMetricsMath";

export default function RangeSelect({ value }: { value: RangeKey }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  return (
    <Select
      value={value}
      onValueChange={(next) => {
        const q = new URLSearchParams(params);
        q.set("range", next);
        router.push(`${pathname}?${q.toString()}`);
      }}
    >
      <SelectTrigger className="w-40" aria-label="Date range">
        {/* Explicit label so the server render isn't blank before hydration. */}
        <SelectValue>{RANGE_OPTIONS.find((r) => r.key === value)?.label}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {RANGE_OPTIONS.map((r) => (
          <SelectItem key={r.key} value={r.key}>
            {r.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
