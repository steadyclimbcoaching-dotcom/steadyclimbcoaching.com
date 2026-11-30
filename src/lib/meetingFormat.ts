// How a session happens. "online" means a video session Richard sets up
// himself and emails the link for — used while neither Zoom nor Google Meet
// is connected. Coaching is online only now; "in_person" stays so bookings
// made before that still display. Stored as-is in bookings.video_provider.
export const MEETING_FORMATS = ["zoom", "google_meet", "in_person", "online"] as const;
export type MeetingFormat = (typeof MEETING_FORMATS)[number];

/** True for the providers the site creates a meeting link with itself. */
export function createsMeetingLink(format: string | null | undefined): format is "zoom" | "google_meet" {
  return format === "zoom" || format === "google_meet";
}
