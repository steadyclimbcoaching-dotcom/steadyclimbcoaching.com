import { describe, expect, it } from "vitest";
import { buildClientTimeline, type TimelineBooking } from "./clientTimeline";

const now = new Date("2026-12-11T12:00:00Z");
const opts = { now, formatWhen: (d: Date) => d.toISOString().slice(0, 10) };
const d = (s: string) => new Date(s);

function booking(over: Partial<TimelineBooking> = {}): TimelineBooking {
  return {
    id: 1,
    sessionType: "training_session",
    status: "confirmed",
    source: "site",
    scheduledStart: d("2026-12-05T15:00:00Z"),
    scheduledEnd: d("2026-12-05T16:00:00Z"),
    createdAt: d("2026-12-01T10:00:00Z"),
    followUpSentAt: null,
    cancelledAt: null,
    payment: null,
    ...over,
  };
}

describe("buildClientTimeline", () => {
  it("dates a cancellation when it was recorded", () => {
    const events = buildClientTimeline(
      { bookings: [booking({ status: "cancelled", cancelledAt: d("2026-12-03T09:00:00Z") })], questionnaires: [], notes: [] },
      opts,
    );
    expect(events.map((e) => e.title)).toEqual(["Cancelled the training session", "Booked a training session"]);
    expect(events[1].detail).toBe("For 2026-12-05");
  });

  it("turns a paid, finished session into booked → paid → had, newest first", () => {
    const events = buildClientTimeline(
      {
        bookings: [
          booking({
            payment: {
              amountCents: 15000,
              currency: "usd",
              kind: "one_time_session",
              completedAt: d("2026-12-01T10:05:00Z"),
              refundedCents: null,
              refundedAt: null,
            },
          }),
        ],
        questionnaires: [],
        notes: [],
      },
      opts,
    );
    expect(events.map((e) => e.title)).toEqual(["Had a training session", "Paid $150", "Booked a training session"]);
    expect(events[2].detail).toBe("For 2026-12-05");
  });

  it("marks cancellations and refunds, and doesn't claim a cancelled session happened", () => {
    const events = buildClientTimeline(
      {
        bookings: [
          booking({
            status: "cancelled",
            payment: {
              amountCents: 15000,
              currency: "usd",
              kind: "one_time_session",
              completedAt: d("2026-12-01T10:05:00Z"),
              refundedCents: 15000,
              refundedAt: d("2026-12-03T09:00:00Z"),
            },
          }),
        ],
        questionnaires: [],
        notes: [],
      },
      opts,
    );
    expect(events.map((e) => e.kind)).toEqual(["refunded", "paid", "booked"]);
    expect(events[2].detail).toContain("later cancelled");
  });

  it("says who added an admin booking, and an off-site payment", () => {
    const events = buildClientTimeline(
      {
        bookings: [
          booking({
            source: "admin",
            scheduledStart: d("2026-12-20T15:00:00Z"),
            scheduledEnd: d("2026-12-20T16:00:00Z"),
            payment: {
              amountCents: 12000,
              currency: "usd",
              kind: "offsite",
              completedAt: d("2026-12-01T10:00:00Z"),
              refundedCents: null,
              refundedAt: null,
            },
          }),
        ],
        questionnaires: [],
        notes: [],
      },
      opts,
    );
    // Future session: no "Had a…" yet.
    expect(events.map((e) => e.title)).toEqual(["Paid $120 outside the site", "You added a training session"]);
  });

  it("tells first questionnaire, later edits and the waiver apart, and shortens notes", () => {
    const events = buildClientTimeline(
      {
        bookings: [],
        questionnaires: [
          { id: 2, rootId: 1, createdAt: d("2026-12-04T00:00:00Z"), waiverSignedAt: d("2026-12-04T00:00:00Z") },
          { id: 1, rootId: 1, createdAt: d("2026-12-02T00:00:00Z"), waiverSignedAt: d("2026-12-02T00:00:00Z") },
        ],
        notes: [{ id: 1, body: "x".repeat(200), authorRole: "client", createdAt: d("2026-12-06T00:00:00Z") }],
      },
      opts,
    );
    expect(events.map((e) => e.title)).toEqual([
      "You added a note",
      "Updated their questionnaire answers",
      "Signed the waiver",
      "Filled in the questionnaire",
    ]);
    expect(events[0].detail!.length).toBeLessThanOrEqual(90);
  });
});
