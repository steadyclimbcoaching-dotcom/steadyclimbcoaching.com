import { describe, expect, it } from "vitest";
import { bookingConfirmationEmailHtml } from "./bookingEmails";

const base = { clientName: "Ana Lopez", start: new Date("2026-12-01T15:00:00Z"), label: "Single session" };

describe("bookingConfirmationEmailHtml meeting line", () => {
  it("links the call when there's a join URL", () => {
    const html = bookingConfirmationEmailHtml({ ...base, joinUrl: "https://zoom.us/j/1", meetingFormat: "zoom" });
    expect(html).toContain('href="https://zoom.us/j/1"');
  });

  it("doesn't promise a video link for an in-person session", () => {
    const html = bookingConfirmationEmailHtml({ ...base, joinUrl: null, meetingFormat: "in_person" });
    expect(html).toContain("in person");
    expect(html).not.toContain("video link");
  });

  it("tells an online client a link is coming", () => {
    const html = bookingConfirmationEmailHtml({ ...base, joinUrl: null, meetingFormat: "online" });
    expect(html).toContain("email you a video link");
  });
});
