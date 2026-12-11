import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { TableHead } from "@/components/ui/table";
import { cn } from "@/lib/utils";

/**
 * A table header that sorts by its column. The first click uses the
 * column's natural order (biggest or newest first, A–Z for names); clicking
 * again flips it. Keeps the other filters, goes back to page 1.
 */
export default function SortableHead({
  label,
  sortKey,
  firstDir,
  current,
  basePath,
  params,
  align = "left",
  className,
}: {
  label: string;
  sortKey: string;
  firstDir: "asc" | "desc";
  current: { sort: string; dir: "asc" | "desc" };
  basePath: string;
  params: Record<string, string | undefined>;
  align?: "left" | "right";
  className?: string;
}) {
  const active = current.sort === sortKey;
  const nextDir = active ? (current.dir === "asc" ? "desc" : "asc") : firstDir;
  const qs = new URLSearchParams(
    Object.entries({ ...params, sort: sortKey, dir: nextDir }).filter(([, v]) => v) as [string, string][],
  );
  const Icon = !active ? ArrowUpDown : current.dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <TableHead
      className={cn(align === "right" && "text-right", className)}
      aria-sort={active ? (current.dir === "asc" ? "ascending" : "descending") : "none"}
    >
      <Link
        href={`${basePath}?${qs}`}
        scroll={false}
        className={cn(
          "-mx-1 inline-flex items-center gap-1 rounded px-1 hover:text-foreground",
          align === "right" && "flex-row-reverse",
          active && "text-foreground",
        )}
      >
        {label}
        <Icon className={cn("size-3.5", !active && "opacity-40")} aria-hidden />
        <span className="sr-only">
          {active ? `, sorted ${current.dir === "asc" ? "ascending" : "descending"}. ` : ". "}Sort{" "}
          {nextDir === "asc" ? "ascending" : "descending"}
        </span>
      </Link>
    </TableHead>
  );
}
