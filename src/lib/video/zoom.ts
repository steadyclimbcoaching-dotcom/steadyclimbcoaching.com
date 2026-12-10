// Zoom Server-to-Server OAuth (https://developers.zoom.us/docs/internal-apps/s2s-oauth/)
// — no per-booking user consent needed, unlike Google Meet: this
// authenticates as the trainer's own Zoom account using an app created in
// the Zoom Marketplace (Account ID + Client ID + Client Secret). The access
// token is short-lived (~1hr) and cached in memory between calls; if the
// process restarts the cache is simply empty and the next call re-fetches.
interface TokenCache {
  token: string;
  expiresAt: number;
}
let cache: TokenCache | null = null;

export function isZoomConfigured(): boolean {
  return !!(
    process.env.ZOOM_ACCOUNT_ID &&
    process.env.ZOOM_CLIENT_ID &&
    process.env.ZOOM_CLIENT_SECRET
  );
}

async function getAccessToken(): Promise<string> {
  if (cache && cache.expiresAt > Date.now()) return cache.token;

  const accountId = process.env.ZOOM_ACCOUNT_ID;
  const clientId = process.env.ZOOM_CLIENT_ID;
  const clientSecret = process.env.ZOOM_CLIENT_SECRET;
  if (!accountId || !clientId || !clientSecret) {
    throw new Error("Zoom is not configured (ZOOM_ACCOUNT_ID/ZOOM_CLIENT_ID/ZOOM_CLIENT_SECRET)");
  }

  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
  const res = await fetch(
    `https://zoom.us/oauth/token?grant_type=account_credentials&account_id=${accountId}`,
    { method: "POST", headers: { Authorization: `Basic ${basic}` } },
  );
  if (!res.ok) {
    throw new Error(`Zoom token request failed: ${res.status} ${await res.text()}`);
  }
  const data = (await res.json()) as { access_token: string; expires_in: number };
  // Refresh 60s early so a token doesn't expire mid-request.
  cache = { token: data.access_token, expiresAt: Date.now() + (data.expires_in - 60) * 1000 };
  return cache.token;
}

export interface CreatedMeeting {
  joinUrl: string;
  meetingId: string;
}

export async function createZoomMeeting(opts: {
  topic: string;
  startTime: Date;
  durationMinutes: number;
}): Promise<CreatedMeeting> {
  const token = await getAccessToken();
  const res = await fetch("https://api.zoom.us/v2/users/me/meetings", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      topic: opts.topic,
      type: 2, // scheduled meeting
      start_time: opts.startTime.toISOString(),
      duration: opts.durationMinutes,
      settings: { join_before_host: true, waiting_room: true },
    }),
  });
  if (!res.ok) {
    throw new Error(`Zoom meeting creation failed: ${res.status} ${await res.text()}`);
  }
  const data = (await res.json()) as { join_url: string; id: number };
  return { joinUrl: data.join_url, meetingId: String(data.id) };
}

/** Deletes a scheduled meeting. A meeting that's already gone counts as done. */
export async function deleteZoomMeeting(meetingId: string): Promise<void> {
  const token = await getAccessToken();
  const res = await fetch(`https://api.zoom.us/v2/meetings/${encodeURIComponent(meetingId)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok && res.status !== 404) {
    throw new Error(`Zoom meeting deletion failed: ${res.status} ${await res.text()}`);
  }
}
