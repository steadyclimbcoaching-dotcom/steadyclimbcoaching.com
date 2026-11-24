import { describe, expect, it } from "vitest";
import { createsMeetingLink } from "./meetingFormat";

describe("createsMeetingLink", () => {
  it("is true only for the providers the site creates links with", () => {
    expect(createsMeetingLink("zoom")).toBe(true);
    expect(createsMeetingLink("google_meet")).toBe(true);
    expect(createsMeetingLink("in_person")).toBe(false);
    expect(createsMeetingLink("online")).toBe(false);
    expect(createsMeetingLink(null)).toBe(false);
  });
});
