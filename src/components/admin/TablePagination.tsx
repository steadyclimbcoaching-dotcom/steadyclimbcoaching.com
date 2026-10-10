import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

// "Showing 1 to 20 of 54" + prev/next, as plain links that keep the
// current filters (server-rendered — no client state).
export default function TablePagination({
  page,
  pageSize,
  total,
  basePath,
  params,
}: {
  page: number;
  pageSize: number;
  total: number;
  basePath: string;
  params: Record<string, string | undefined>;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const href = (p: number) => {
    const sp = new URLSearchParams(
      Object.entries({ ...params, page: p > 1 ? String(p) : undefined }).filter(([, v]) => v) as [string, string][],
    );
    return `${basePath}${sp.size ? `?${sp}` : ""}`;
  };
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t px-6 pt-4 text-sm text-muted-foreground">
      <p>
        Showing {from} to {to} of {total}
      </p>
      <div className="flex items-center gap-2">
        <span>
          Page {page} of {pages}
        </span>
        {page > 1 ? (
          <Button asChild variant="outline" size="icon" aria-label="Previous page">
            <Link href={href(page - 1)}>
              <ChevronLeft />
            </Link>
          </Button>
        ) : (
          <Button variant="outline" size="icon" disabled aria-label="Previous page">
            <ChevronLeft />
          </Button>
        )}
        {page < pages ? (
          <Button asChild variant="outline" size="icon" aria-label="Next page">
            <Link href={href(page + 1)}>
              <ChevronRight />
            </Link>
          </Button>
        ) : (
          <Button variant="outline" size="icon" disabled aria-label="Next page">
            <ChevronRight />
          </Button>
        )}
      </div>
    </div>
  );
}

export function parsePage(value: string | undefined): number {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : 1;
}
