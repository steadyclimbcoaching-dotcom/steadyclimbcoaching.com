"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";

// For a booking Richard added as "not paid yet": records the cash/Venmo
// payment once it comes in, so it counts toward revenue.
export default function MarkPaidButton({
  bookingId,
  clientName,
  defaultAmountCents,
}: {
  bookingId: number;
  clientName: string;
  defaultAmountCents: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState((defaultAmountCents / 100).toString());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const firstName = clientName.trim().split(/\s+/)[0] || "the client";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const amountCents = Math.round(Number(amount) * 100);
    if (!(amountCents > 0)) {
      setError("Enter the amount they paid.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/bookings/${bookingId}/payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amountCents }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Couldn't save. Please try again.");
        return;
      }
      setOpen(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (o) setError(null); }}>
      <PopoverTrigger asChild>
        <Button size="sm" variant="ghost" className="text-muted-foreground hover:text-foreground">
          Mark paid
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72">
        <PopoverHeader>
          <PopoverTitle>Mark as paid?</PopoverTitle>
          <PopoverDescription>For money {firstName} paid outside the site (cash, Venmo…).</PopoverDescription>
        </PopoverHeader>
        <form onSubmit={submit} className="mt-3 flex flex-col gap-3">
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Amount ($)
            <Input type="number" inputMode="decimal" min={0.01} step={0.01} required value={amount} onChange={(e) => setAmount(e.target.value)} />
          </label>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)} disabled={busy}>
              Not yet
            </Button>
            <Button type="submit" size="sm" disabled={busy}>
              {busy ? "Saving…" : "Mark paid"}
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}
