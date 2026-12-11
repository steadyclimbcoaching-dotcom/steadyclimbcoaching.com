"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { formatMoney } from "@/lib/adminMetricsMath";

interface Props {
  bookingId: number;
  clientName: string;
  status: string;
  /** ISO start time: inside the cancellation window, no refund is due. */
  startsAt: string;
  /** The completed payment for this booking, if there was one. */
  payment?: { amountCents: number; currency: string; refunded: boolean; offsite?: boolean } | null;
}

// "Cancel" for an active booking; "Refund" for a cancelled one whose payment
// was never refunded (e.g. a refund that failed, or a payment that came in
// after the cancellation). Both go through the same endpoint.
// From the Terms: free to cancel with at least this much notice.
const POLICY_HOURS = 24;

export default function CancelBookingButton({ bookingId, clientName, status, startsAt, payment }: Props) {
  const router = useRouter();
  const active = status === "confirmed" || status === "pending_payment";
  // Off-site payments (cash, Venmo…) can't be refunded through Stripe.
  const refundable = !!payment && !payment.refunded && !payment.offsite;
  const [open, setOpen] = useState(false);
  const [notifyClient, setNotifyClient] = useState(true);
  const [refund, setRefund] = useState(true);
  // Worked out when the popover opens, so it's right even if the page has
  // been open a while.
  const [lateNotice, setLateNotice] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  if (!active && !(status === "cancelled" && refundable)) return null;

  const firstName = clientName.trim().split(/\s+/)[0] || "the client";
  const amount = payment ? formatMoney(payment.amountCents, payment.currency) : "";

  async function submit() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/bookings/${bookingId}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notifyClient, refund: refundable && refund }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage({ text: data.error ?? "Something went wrong. Please try again.", error: true });
        return;
      }
      if (data.refund?.status === "failed") {
        setMessage({
          text: `${data.cancelled ? "Cancelled, but the refund" : "The refund"} didn't go through: ${data.refund.error} Try again, or refund it in Stripe.`,
          error: true,
        });
      } else {
        setOpen(false);
      }
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) return;
        setMessage(null);
        const late = new Date(startsAt).getTime() - Date.now() < POLICY_HOURS * 3_600_000;
        setLateNotice(late);
        // Inside the window the client isn't owed a refund: start unticked,
        // but leave it one click away for emergencies.
        setRefund(!late);
      }}
    >
      <PopoverTrigger asChild>
        {/* Quiet in the row; the red is saved for the confirm button. */}
        <Button size="sm" variant="ghost" className="text-muted-foreground hover:text-foreground">
          {active ? "Cancel" : "Refund"}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80">
        <PopoverHeader>
          <PopoverTitle>{active ? "Cancel this booking?" : `Refund ${amount}?`}</PopoverTitle>
          <PopoverDescription>
            {active
              ? "The time opens up for someone else to book straight away. This can't be undone."
              : `${firstName}'s booking is already cancelled, but the payment wasn't refunded.`}
          </PopoverDescription>
        </PopoverHeader>

        <div className="mt-3 flex flex-col gap-2 text-sm">
          {refundable && active && lateNotice && (
            <p className="rounded-md bg-amber-500/10 px-2.5 py-2 text-xs text-amber-700 dark:text-amber-400">
              It&apos;s less than {POLICY_HOURS} hours before the session, so under your cancellation policy no refund
              is due. Tick the box to refund anyway, for an emergency say.
            </p>
          )}
          {refundable && active && (
            <label className="flex items-start gap-2">
              <input type="checkbox" className="mt-0.5" checked={refund} onChange={(e) => setRefund(e.target.checked)} />
              <span>
                Refund {amount} to {firstName}&apos;s card
              </span>
            </label>
          )}
          {payment?.offsite && !payment.refunded && active && (
            <p className="text-xs text-muted-foreground">
              {firstName} paid {amount} outside the site, so any refund is up to you.
            </p>
          )}
          <label className="flex items-start gap-2">
            <input type="checkbox" className="mt-0.5" checked={notifyClient} onChange={(e) => setNotifyClient(e.target.checked)} />
            <span>Email {firstName} to let them know</span>
          </label>
          {refundable && (!active || refund) && (
            <p className="text-xs text-muted-foreground">Refunds go back to the card through Stripe and can&apos;t be reversed.</p>
          )}
        </div>

        {message && <p className={`mt-3 text-sm ${message.error ? "text-destructive" : ""}`}>{message.text}</p>}

        <div className="mt-4 flex justify-end gap-2">
          <Button size="sm" variant="ghost" onClick={() => setOpen(false)} disabled={busy}>
            Keep it
          </Button>
          <Button size="sm" variant="destructive" onClick={submit} disabled={busy}>
            {busy ? "Working…" : active ? "Cancel booking" : `Refund ${amount}`}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
