import { db } from "@/lib/db";
import { integrationSettings } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

// Google Meet links are created via a Calendar event (conferenceData
// createRequest), which requires acting AS the trainer's own Google
// account — unlike Zoom's Server-to-Server OAuth, there's no
// account-to-account app credential for this, so it needs a one-time OAuth
// consent from the trainer (api/admin/google/connect + callback) whose
// refresh token is persisted here rather than in an env var, since it's
// obtained at runtime through a user consent flow, not provisioned upfront.
const REFRESH_TOKEN_KEY = "google_refresh_token";

export async function getStoredRefreshToken(): Promise<string | null> {
  const rows = await db
    .select()
    .from(integrationSettings)
    .where(eq(integrationSettings.key, REFRESH_TOKEN_KEY))
    .limit(1);
  return rows[0]?.value ?? null;
}

export async function storeRefreshToken(token: string): Promise<void> {
  await db
    .insert(integrationSettings)
    .values({ key: REFRESH_TOKEN_KEY, value: token })
    .onConflictDoUpdate({
      target: integrationSettings.key,
      set: { value: token, updatedAt: new Date() },
    });
}

export async function disconnectGoogle(): Promise<void> {
  await db
    .delete(integrationSettings)
    .where(eq(integrationSettings.key, REFRESH_TOKEN_KEY));
}

export function isGoogleOAuthClientConfigured(): boolean {
  return !!(
    process.env.GOOGLE_CLIENT_ID &&
    process.env.GOOGLE_CLIENT_SECRET &&
    process.env.NEXT_PUBLIC_SITE_URL
  );
}

export async function isGoogleMeetConfigured(): Promise<boolean> {
  if (!isGoogleOAuthClientConfigured()) return false;
  return (await getStoredRefreshToken()) !== null;
}

async function getAccessToken(): Promise<string> {
  const refreshToken = await getStoredRefreshToken();
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!refreshToken || !clientId || !clientSecret) {
    throw new Error("Google Meet is not connected — connect it from /admin");
  }

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });
  if (!res.ok) {
    throw new Error(`Google token refresh failed: ${res.status} ${await res.text()}`);
  }
  const data = (await res.json()) as { access_token: string };
  return data.access_token;
}

export interface CreatedMeeting {
  joinUrl: string;
  meetingId: string;
}

export async function createGoogleMeetMeeting(opts: {
  summary: string;
  startTime: Date;
  endTime: Date;
  attendeeEmail: string;
}): Promise<CreatedMeeting> {
  const accessToken = await getAccessToken();
  const res = await fetch(
    "https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        summary: opts.summary,
        start: { dateTime: opts.startTime.toISOString() },
        end: { dateTime: opts.endTime.toISOString() },
        attendees: [{ email: opts.attendeeEmail }],
        conferenceData: {
          createRequest: {
            requestId: crypto.randomUUID(),
            conferenceSolutionKey: { type: "hangoutsMeet" },
          },
        },
      }),
    },
  );
  if (!res.ok) {
    throw new Error(`Google Calendar event creation failed: ${res.status} ${await res.text()}`);
  }
  const data = (await res.json()) as {
    id: string;
    hangoutLink?: string;
    conferenceData?: { entryPoints?: { entryPointType: string; uri: string }[] };
  };
  const joinUrl =
    data.hangoutLink ??
    data.conferenceData?.entryPoints?.find((e) => e.entryPointType === "video")?.uri;
  if (!joinUrl) throw new Error("Google Calendar did not return a Meet link");
  return { joinUrl, meetingId: data.id };
}

/** Deletes the calendar event (and with it the Meet link). sendUpdates=none:
 * the client hears about the cancellation from our own email, not Google's.
 * An event that's already gone counts as done. */
export async function deleteGoogleMeetEvent(eventId: string): Promise<void> {
  const accessToken = await getAccessToken();
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}?sendUpdates=none`,
    { method: "DELETE", headers: { Authorization: `Bearer ${accessToken}` } },
  );
  if (!res.ok && res.status !== 404 && res.status !== 410) {
    throw new Error(`Google Calendar event deletion failed: ${res.status} ${await res.text()}`);
  }
}
