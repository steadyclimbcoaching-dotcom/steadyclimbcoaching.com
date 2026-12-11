import Link from "next/link";
import { CalendarDays, List } from "lucide-react";
import { cn } from "@/lib/utils";

/** List / Calendar switch for the Bookings page. Plain links, so the view is in the URL. */
export default function BookingsViewToggle({ view }: { view: "list" | "calendar" }) {
  const item = (active: boolean) =>
    cn(
      "inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium transition-colors [&_svg]:size-4",
      active ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
    );
  return (
    <nav aria-label="Bookings view" className="inline-flex h-8 items-center rounded-lg bg-muted p-0.5">
      <Link href="/admin/bookings" className={item(view === "list")} aria-current={view === "list" ? "page" : undefined}>
        <List /> List
      </Link>
      <Link
        href="/admin/bookings?view=calendar"
        className={item(view === "calendar")}
        aria-current={view === "calendar" ? "page" : undefined}
      >
        <CalendarDays /> Calendar
      </Link>
    </nav>
  );
}
