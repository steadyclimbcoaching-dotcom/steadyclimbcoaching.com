"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CalendarPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { timeInputToMinutes } from "@/lib/timeInput";

type SessionType = "training_session" | "discovery_call";
type PaymentKind = "offsite" | "unpaid" | "free";

export interface AddBookingSheetProps {
  size?: "sm" | "default";
  today: string;
  timeZoneLabel: string;
  sessionTypes: Record<SessionType, { label: string; durationMinutes: number }>;
  sessionPriceCents: number;
  videoOptions: { zoom: boolean; google_meet: boolean };
  clients: { name: string; email: string }[];
  defaultClient?: { name: string; email: string };
  /** Pre-fills the date, e.g. the day clicked on the calendar. */
  defaultDate?: string;
  /** Controlled from outside (the calendar) instead of by its own button. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

// Native <select>, styled to match the shadcn <Input>.
const SELECT_CLASS =
  "h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/30";

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium">
      {label}
      {children}
      {hint && <span className="text-xs font-normal text-muted-foreground">{hint}</span>}
    </label>
  );
}

const clientOption = (c: { name: string; email: string }) => `${c.name} — ${c.email}`;

export default function AddBookingSheet(props: AddBookingSheetProps) {
  const { sessionTypes, videoOptions } = props;
  const router = useRouter();
  const listId = useId();
  const defaultFormat = videoOptions.zoom ? "zoom" : videoOptions.google_meet ? "google_meet" : "online";

  const [ownOpen, setOwnOpen] = useState(false);
  const controlled = props.open !== undefined;
  const open = controlled ? props.open! : ownOpen;
  const setOpen = (o: boolean) => (controlled ? props.onOpenChange?.(o) : setOwnOpen(o));
  const initialDate = props.defaultDate ?? props.today;
  const [search, setSearch] = useState("");
  const [name, setName] = useState(props.defaultClient?.name ?? "");
  const [email, setEmail] = useState(props.defaultClient?.email ?? "");
  const [sessionType, setSessionType] = useState<SessionType>("training_session");
  const [date, setDate] = useState(initialDate);
  const [time, setTime] = useState("09:00");
  const [duration, setDuration] = useState(sessionTypes.training_session.durationMinutes);
  const [format, setFormat] = useState<string>(defaultFormat);
  const [payment, setPayment] = useState<PaymentKind>("offsite");
  const [amount, setAmount] = useState((props.sessionPriceCents / 100).toString());
  const [emailClient, setEmailClient] = useState(true);
  const [issues, setIssues] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function reset() {
    setSearch("");
    setName(props.defaultClient?.name ?? "");
    setEmail(props.defaultClient?.email ?? "");
    setSessionType("training_session");
    setDate(initialDate);
    setTime("09:00");
    setDuration(sessionTypes.training_session.durationMinutes);
    setFormat(defaultFormat);
    setPayment("offsite");
    setAmount((props.sessionPriceCents / 100).toString());
    setEmailClient(true);
    setIssues(null);
    setError(null);
  }

  function pickClient(value: string) {
    setSearch(value);
    const match = props.clients.find((c) => clientOption(c) === value);
    if (match) {
      setName(match.name);
      setEmail(match.email);
      setSearch("");
    }
  }

  function changeType(t: SessionType) {
    setSessionType(t);
    setDuration(sessionTypes[t].durationMinutes);
    // The strategy call is free on the site; a session costs the usual price.
    setPayment(t === "discovery_call" ? "free" : "offsite");
  }

  // Anything that changes the time makes earlier warnings stale.
  function touched<T>(set: (v: T) => void) {
    return (v: T) => {
      set(v);
      setIssues(null);
    };
  }

  async function submit(confirmIssues: boolean) {
    setError(null);
    const amountCents = Math.round(Number(amount) * 100);
    if (payment === "offsite" && !(amountCents > 0)) {
      setError("Enter the amount they paid, or choose “Not paid yet”.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/admin/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionType,
          date,
          startMinutes: timeInputToMinutes(time),
          durationMinutes: duration,
          clientName: name,
          clientEmail: email,
          meetingFormat: format,
          payment: payment === "offsite" ? { kind: "offsite", amountCents } : { kind: payment },
          emailClient,
          confirmIssues,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409 && Array.isArray(data.issues)) {
        setIssues(data.issues.map((i: { message: string }) => i.message));
        return;
      }
      if (!res.ok) {
        setError(data.error ?? "Couldn't add the booking. Please try again.");
        return;
      }
      setOpen(false);
      reset();
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) reset();
      }}
    >
      {!controlled && (
        <SheetTrigger asChild>
          <Button size={props.size}>
            <CalendarPlus /> Add booking
          </Button>
        </SheetTrigger>
      )}
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Add a booking</SheetTitle>
          <SheetDescription>
            For sessions arranged by phone, text or in person. The time comes off your booking page straight away.
          </SheetDescription>
        </SheetHeader>

        <form
          id="add-booking"
          className="flex flex-col gap-5 px-4 pb-4"
          onSubmit={(e) => {
            e.preventDefault();
            submit(false);
          }}
        >
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-2 text-sm font-semibold">Client</legend>
            {props.clients.length > 0 && (
              <Field label="Find an existing client" hint="Or fill in a new one below.">
                <Input
                  list={listId}
                  placeholder="Start typing a name or email"
                  value={search}
                  onChange={(e) => pickClient(e.target.value)}
                />
                <datalist id={listId}>
                  {props.clients.map((c) => (
                    <option key={c.email} value={clientOption(c)} />
                  ))}
                </datalist>
              </Field>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Name">
                <Input required maxLength={200} value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
              <Field label="Email">
                <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </Field>
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-3">
            <legend className="mb-2 text-sm font-semibold">When</legend>
            <Field label="Session">
              <select
                className={SELECT_CLASS}
                value={sessionType}
                onChange={(e) => {
                  changeType(e.target.value as SessionType);
                  setIssues(null);
                }}
              >
                <option value="training_session">{sessionTypes.training_session.label}</option>
                <option value="discovery_call">{sessionTypes.discovery_call.label}</option>
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Date">
                <Input type="date" required value={date} onChange={(e) => touched(setDate)(e.target.value)} />
              </Field>
              <Field label="Start">
                <Input type="time" required step={300} value={time} onChange={(e) => touched(setTime)(e.target.value)} />
              </Field>
            </div>
            <Field label="Length (minutes)" hint={`Times are ${props.timeZoneLabel}.`}>
              <Input
                type="number"
                required
                min={15}
                max={240}
                step={5}
                value={duration}
                onChange={(e) => touched(setDuration)(Number(e.target.value))}
              />
            </Field>
            <Field label="Where">
              <select className={SELECT_CLASS} value={format} onChange={(e) => setFormat(e.target.value)}>
                {videoOptions.zoom && <option value="zoom">Zoom (link added automatically)</option>}
                {videoOptions.google_meet && <option value="google_meet">Google Meet (link added automatically)</option>}
                <option value="online">Online — I&apos;ll send the link</option>
                <option value="in_person">In person</option>
              </select>
            </Field>
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-semibold">Payment</legend>
            {(
              [
                ["offsite", "Paid outside the site", "Cash, Venmo, Zelle… counts toward your revenue."],
                ["unpaid", "Not paid yet", "You can mark it paid later from Bookings."],
                ["free", "Free", undefined],
              ] as const
            ).map(([value, label, hint]) => (
              <div key={value}>
                <label className="flex items-start gap-2 text-sm">
                  <input
                    type="radio"
                    name="payment"
                    className="mt-0.5 size-4 accent-primary"
                    checked={payment === value}
                    onChange={() => setPayment(value)}
                  />
                  <span>
                    {label}
                    {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
                  </span>
                </label>
                {value === "offsite" && payment === "offsite" && (
                  <div className="mt-2 mb-1 ml-6 max-w-40">
                    <Field label="Amount ($)">
                      <Input
                        type="number"
                        inputMode="decimal"
                        min={0.01}
                        step={0.01}
                        required
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                      />
                    </Field>
                  </div>
                )}
              </div>
            ))}
          </fieldset>

          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-0.5 size-4 accent-primary"
              checked={emailClient}
              onChange={(e) => setEmailClient(e.target.checked)}
            />
            <span>
              Email {name.trim().split(/\s+/)[0] || "the client"} a confirmation
              <span className="block text-xs text-muted-foreground">
                {sessionType === "training_session"
                  ? "Includes the time, the video link and their questionnaire and waiver."
                  : "Includes the time and the video link."}
              </span>
            </span>
          </label>

          {issues && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm" role="alert">
              <p className="flex items-center gap-2 font-medium">
                <AlertTriangle className="size-4 text-amber-600" /> Before you book this:
              </p>
              <ul className="mt-1.5 list-disc pl-6 text-muted-foreground">
                {issues.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </div>
          )}
          {error && <p className="text-sm text-destructive">{error}</p>}
        </form>

        <SheetFooter className="border-t">
          {issues ? (
            <div className="flex gap-2">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setIssues(null)} disabled={busy}>
                Change it
              </Button>
              <Button type="button" className="flex-1" onClick={() => submit(true)} disabled={busy}>
                {busy ? "Adding…" : "Book anyway"}
              </Button>
            </div>
          ) : (
            <Button type="submit" form="add-booking" disabled={busy}>
              {busy ? "Adding…" : "Add booking"}
            </Button>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
