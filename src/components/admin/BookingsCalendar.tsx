"use client";

import Link from "next/link";
import { useState } from "react";
import { CalendarPlus, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import BookingStatusBadge, { sessionTypeLabel } from "@/components/admin/BookingStatusBadge";
import CancelBookingButton from "@/components/admin/CancelBookingButton";
import MarkPaidButton from "@/components/admin/MarkPaidButton";
import AddBookingSheet, { type AddBookingSheetProps } from "@/components/admin/AddBookingSheet";
import { formatMoney } from "@/lib/adminMetricsMath";
import { cn } from "@/lib/utils";

export interface CalendarEvent {
  id: number;
  /** "YYYY-MM-DD" in Richard's time zone. */
  day: string;
  start: string;
  end: string;
  startsAt: string;
  past: boolean;
  clientName: string;
  clientEmail: string;
  sessionType: string;
  status: string;
  videoProvider: string | null;
  joinUrl: string | null;
  manualPayment: string | null;
  payment: { amountCents: number; currency: string; refunded: boolean; offsite: boolean } | null;
}

export interface CalendarBlock {
  id: number;
  day: string;
  /** Both null: the whole day is off. */
  startMinutes: number | null;
  endMinutes: number | null;
  reason: string | null;
}

interface Props {
  month: string;
  prevMonth: string;
  nextMonth: string;
  thisMonth: string;
  today: string;
  days: string[];
  events: CalendarEvent[];
  blocks: CalendarBlock[];
  priceCents: number;
  addBooking: Omit<AddBookingSheetProps, "size" | "defaultClient" | "defaultDate" | "open" | "onOpenChange">;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MAX_CHIPS = 3;

// Training and calls read apart at a glance; the same pair is used in the legend.
const TYPE_STYLE: Record<string, { chip: string; dot: string; bar: string }> = {
  training_session: {
    chip: "bg-emerald-500/12 text-emerald-900 hover:bg-emerald-500/20 dark:text-emerald-200",
    dot: "bg-emerald-500",
    bar: "bg-emerald-500",
  },
  discovery_call: {
    chip: "bg-sky-500/12 text-sky-900 hover:bg-sky-500/20 dark:text-sky-200",
    dot: "bg-sky-500",
    bar: "bg-sky-500",
  },
};
const style = (type: string) => TYPE_STYLE[type] ?? TYPE_STYLE.training_session;

function utcDate(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}
const fmt = (date: string, opts: Intl.DateTimeFormatOptions) =>
  utcDate(date).toLocaleDateString("en-US", { timeZone: "UTC", ...opts });

function minutesLabel(m: number) {
  const h = Math.floor(m / 60) % 24;
  const mm = m % 60;
  return `${h % 12 || 12}${mm ? `:${String(mm).padStart(2, "0")}` : ""} ${h < 12 ? "AM" : "PM"}`;
}

function blockLabel(b: CalendarBlock) {
  const when =
    b.startMinutes == null || b.endMinutes == null
      ? "All day"
      : `${minutesLabel(b.startMinutes)} – ${minutesLabel(b.endMinutes)}`;
  return b.reason ? `${when} · ${b.reason}` : when;
}

const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;
const calendarHref = (month: string) => `/admin/bookings?view=calendar&month=${month}`;

function where(e: CalendarEvent) {
  if (e.joinUrl) {
    return (
      <a href={e.joinUrl} className="text-primary underline underline-offset-4">
        Join link
      </a>
    );
  }
  if (e.videoProvider === "in_person") return "In person";
  if (e.videoProvider === "online") return "Online — send link";
  return "Video link to follow";
}

function paid(e: CalendarEvent) {
  if (e.payment) {
    const amount = formatMoney(e.payment.amountCents, e.payment.currency);
    if (e.payment.refunded) return `${amount} · refunded`;
    return e.payment.offsite ? `${amount} · paid off-site` : `${amount} · paid`;
  }
  if (e.manualPayment === "unpaid") return <span className="text-amber-600 dark:text-amber-500">Not paid yet</span>;
  if (e.manualPayment === "free" || e.sessionType === "discovery_call") return "Free";
  if (e.status === "pending_payment") return "Waiting for checkout";
  return "—";
}

export default function BookingsCalendar(props: Props) {
  const { month, today, days, events, blocks } = props;
  const [openDay, setOpenDay] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<number | null>(null);
  const [addDate, setAddDate] = useState<string | null>(null);

  const eventsByDay = new Map<string, CalendarEvent[]>();
  for (const e of events) eventsByDay.set(e.day, [...(eventsByDay.get(e.day) ?? []), e]);
  const blocksByDay = new Map<string, CalendarBlock[]>();
  for (const b of blocks) blocksByDay.set(b.day, [...(blocksByDay.get(b.day) ?? []), b]);
  const dayOff = (day: string) => (blocksByDay.get(day) ?? []).some((b) => b.startMinutes == null);

  const showDay = (day: string, eventId: number | null = null) => {
    setFocusId(eventId);
    setOpenDay(day);
  };
  const addOn = (day: string) => {
    setOpenDay(null);
    setAddDate(day);
  };

  const monthTitle = fmt(`${month}-01`, { month: "long", year: "numeric" });
  const inMonth = (day: string) => day.startsWith(month);
  // Six rows only when the month needs them.
  const weeks = Array.from({ length: 6 }, (_, w) => days.slice(w * 7, w * 7 + 7)).filter(
    (week, w) => w < 4 || week.some(inMonth),
  );
  const monthDaysWithEvents = days.filter((d) => inMonth(d) && (eventsByDay.has(d) || blocksByDay.has(d)));

  const openEvents = openDay ? (eventsByDay.get(openDay) ?? []) : [];
  const openBlocks = openDay ? (blocksByDay.get(openDay) ?? []) : [];

  return (
    <Card className="gap-0 py-0">
      {/* Month navigation and legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 md:px-6">
        <div className="flex items-center gap-2">
          <Button asChild size="sm" variant="outline">
            <Link href={calendarHref(props.thisMonth)}>Today</Link>
          </Button>
          <div className="flex items-center">
            <Button asChild size="icon" variant="ghost" className="size-8">
              <Link href={calendarHref(props.prevMonth)} aria-label="Previous month">
                <ChevronLeft />
              </Link>
            </Button>
            <Button asChild size="icon" variant="ghost" className="size-8">
              <Link href={calendarHref(props.nextMonth)} aria-label="Next month">
                <ChevronRight />
              </Link>
            </Button>
          </div>
          <h2 className="text-lg font-semibold tracking-tight">{monthTitle}</h2>
        </div>
        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-emerald-500" /> Training
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-sky-500" /> Strategy call
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-muted-foreground/40" /> Time off
          </span>
        </div>
      </div>

      <div className="grid grid-cols-7 border-b text-center text-xs font-medium text-muted-foreground">
        {WEEKDAYS.map((d) => (
          <div key={d} className="py-2">
            <span className="hidden sm:inline">{d}</span>
            <span className="sm:hidden">{d[0]}</span>
          </div>
        ))}
      </div>

      {/* The grid. Wide screens show the sessions in each day; phones show
          dots and open the day on tap. */}
      <div className="grid grid-cols-7">
        {weeks.flat().map((day, i) => {
          const list = eventsByDay.get(day) ?? [];
          const partBlocks = (blocksByDay.get(day) ?? []).filter((b) => b.startMinutes != null);
          const off = dayOff(day);
          const isToday = day === today;
          const dayNumber = Number(day.slice(8));
          const label = fmt(day, { weekday: "long", month: "long", day: "numeric" });
          return (
            <div
              key={day}
              onClick={() => showDay(day)}
              className={cn(
                "group relative flex min-h-16 cursor-pointer flex-col gap-1 border-b p-1 text-left transition-colors hover:bg-muted/40 md:min-h-28 md:p-1.5",
                i % 7 !== 6 && "border-r",
                !inMonth(day) && "bg-muted/20 text-muted-foreground",
                off && "bg-muted/60",
              )}
            >
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  aria-label={`${label}: ${list.length} booking${list.length === 1 ? "" : "s"}`}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    showDay(day);
                  }}
                  className={cn(
                    "flex size-6 items-center justify-center rounded-full text-xs tabular-nums md:size-7 md:text-sm",
                    isToday && "bg-primary font-semibold text-primary-foreground",
                    !isToday && !inMonth(day) && "text-muted-foreground/70",
                  )}
                >
                  {dayNumber}
                </button>
                <button
                  type="button"
                  aria-label={`Add a booking on ${label}`}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    addOn(day);
                  }}
                  className="hidden size-6 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:bg-muted hover:text-foreground focus-visible:opacity-100 md:flex"
                >
                  <Plus className="size-4" />
                </button>
              </div>

              {off && <p className="hidden truncate px-1 text-xs text-muted-foreground md:block">Time off</p>}

              {/* Wide screens: chips */}
              <div className="hidden flex-col gap-0.5 md:flex">
                {list.slice(0, MAX_CHIPS).map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      showDay(day, e.id);
                    }}
                    className={cn(
                      "flex w-full items-center gap-1 truncate rounded px-1.5 py-0.5 text-left text-xs",
                      style(e.sessionType).chip,
                      e.status === "pending_payment" && "border border-dashed border-current/40",
                      e.past && "opacity-60",
                    )}
                  >
                    <span className="shrink-0 tabular-nums opacity-80">{e.start}</span>
                    <span className="truncate font-medium">{firstName(e.clientName)}</span>
                    {e.manualPayment === "unpaid" && !e.payment && (
                      <span className="ml-auto size-1.5 shrink-0 rounded-full bg-amber-500" aria-label="Not paid yet" />
                    )}
                  </button>
                ))}
                {list.length > MAX_CHIPS && (
                  <button
                    type="button"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      showDay(day);
                    }}
                    className="px-1.5 text-left text-xs text-muted-foreground hover:text-foreground"
                  >
                    + {list.length - MAX_CHIPS} more
                  </button>
                )}
                {partBlocks.length > 0 && !off && (
                  <p className="truncate rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                    Off {blockLabel(partBlocks[0]).split(" · ")[0]}
                  </p>
                )}
              </div>

              {/* Phones: dots */}
              <div className="flex flex-wrap justify-center gap-0.5 md:hidden">
                {list.slice(0, 4).map((e) => (
                  <span key={e.id} className={cn("size-1.5 rounded-full", style(e.sessionType).dot)} />
                ))}
                {(off || partBlocks.length > 0) && <span className="size-1.5 rounded-full bg-muted-foreground/40" />}
              </div>
            </div>
          );
        })}
      </div>

      {/* Phones: the month as a list under the grid. */}
      <div className="flex flex-col gap-4 p-4 md:hidden">
        {monthDaysWithEvents.length === 0 && (
          <p className="py-4 text-center text-sm text-muted-foreground">Nothing booked in {monthTitle}.</p>
        )}
        {monthDaysWithEvents.map((day) => (
          <div key={day}>
            <p className={cn("text-xs font-medium text-muted-foreground", day === today && "text-foreground")}>
              {day === today ? "Today · " : ""}
              {fmt(day, { weekday: "short", month: "short", day: "numeric" })}
            </p>
            <ul className="mt-1.5 flex flex-col gap-1.5">
              {(eventsByDay.get(day) ?? []).map((e) => (
                <li key={e.id}>
                  <button
                    type="button"
                    onClick={() => showDay(day, e.id)}
                    className={cn("flex w-full items-center gap-3 rounded-md border px-3 py-2 text-left text-sm", e.past && "opacity-60")}
                  >
                    <span className={cn("h-8 w-1 shrink-0 rounded-full", style(e.sessionType).bar)} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{e.clientName}</span>
                      <span className="block text-xs text-muted-foreground">
                        {e.start} – {e.end} · {sessionTypeLabel(e.sessionType)}
                      </span>
                    </span>
                    {e.manualPayment === "unpaid" && !e.payment && (
                      <span className="text-xs text-amber-600 dark:text-amber-500">Unpaid</span>
                    )}
                  </button>
                </li>
              ))}
              {(blocksByDay.get(day) ?? []).map((b) => (
                <li key={`b${b.id}`} className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
                  Time off · {blockLabel(b)}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {/* One day, in full: every session with its actions. */}
      <Sheet open={openDay !== null} onOpenChange={(o) => !o && setOpenDay(null)}>
        <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-md">
          {openDay && (
            <>
              <SheetHeader>
                <SheetTitle>{fmt(openDay, { weekday: "long", month: "long", day: "numeric" })}</SheetTitle>
                <SheetDescription>
                  {openEvents.length === 0
                    ? "Nothing booked."
                    : `${openEvents.length} booking${openEvents.length === 1 ? "" : "s"}`}
                </SheetDescription>
              </SheetHeader>
              <div className="flex flex-col gap-3 px-4 pb-6">
                <Button size="sm" className="self-start" onClick={() => addOn(openDay)}>
                  <CalendarPlus /> Add booking on this day
                </Button>

                {openBlocks.map((b) => (
                  <p key={b.id} className="rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">
                    Time off · {blockLabel(b)}
                  </p>
                ))}

                {openEvents.map((e) => (
                  <div
                    key={e.id}
                    className={cn("flex gap-3 rounded-lg border p-3", focusId === e.id && "ring-2 ring-ring/50")}
                  >
                    <span className={cn("w-1 shrink-0 rounded-full", style(e.sessionType).bar)} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium tabular-nums">
                            {e.start} – {e.end}
                          </p>
                          <Link
                            href={`/admin/clients/${encodeURIComponent(e.clientEmail)}`}
                            className="block truncate font-medium hover:underline"
                          >
                            {e.clientName}
                          </Link>
                          <p className="truncate text-xs text-muted-foreground">{e.clientEmail}</p>
                        </div>
                        <BookingStatusBadge status={e.status} />
                      </div>
                      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-sm">
                        <dt className="text-muted-foreground">Session</dt>
                        <dd>{sessionTypeLabel(e.sessionType)}</dd>
                        <dt className="text-muted-foreground">Where</dt>
                        <dd>{where(e)}</dd>
                        <dt className="text-muted-foreground">Paid</dt>
                        <dd>{paid(e)}</dd>
                      </dl>
                      <div className="mt-2 -mr-2 flex justify-end gap-1">
                        {e.manualPayment === "unpaid" && !e.payment && e.status === "confirmed" && (
                          <MarkPaidButton bookingId={e.id} clientName={e.clientName} defaultAmountCents={props.priceCents} />
                        )}
                        {!e.past && (
                          <CancelBookingButton
                            bookingId={e.id}
                            clientName={e.clientName}
                            status={e.status}
                            startsAt={e.startsAt}
                            payment={e.payment}
                          />
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      {/* Remounted per day so the form starts on the date that was clicked. */}
      <AddBookingSheet
        key={addDate ?? "closed"}
        {...props.addBooking}
        defaultDate={addDate ?? undefined}
        open={addDate !== null}
        onOpenChange={(o) => !o && setAddDate(null)}
      />
    </Card>
  );
}
