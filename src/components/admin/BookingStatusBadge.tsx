import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

// Outline-style statuses only: the filled "destructive" Badge puts white
// text on --destructive, which the dark admin themes lighten for contrast
// as text — white on it would fail AA.
const STYLES: Record<string, string> = {
  confirmed: "border-primary/40 bg-primary/10 text-primary",
  pending_payment: "border-border text-muted-foreground",
  cancelled: "border-destructive/40 text-destructive",
  expired: "border-destructive/40 text-destructive",
};

const LABELS: Record<string, string> = {
  confirmed: "Confirmed",
  pending_payment: "Awaiting payment",
  cancelled: "Cancelled",
  expired: "Expired",
};

export default function BookingStatusBadge({ status }: { status: string }) {
  return (
    <Badge variant="outline" className={cn("font-medium", STYLES[status])}>
      {LABELS[status] ?? status.replace(/_/g, " ")}
    </Badge>
  );
}

export function sessionTypeLabel(type: string) {
  return type === "training_session" ? "Training session" : "Strategy call";
}
