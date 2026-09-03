// Cloudflare Turnstile server-side verification (Locked Tech Decisions,
// prompt.md) — required on every form that writes to the DB or triggers an
// email.
export async function verifyTurnstile(
  token: string,
  remoteIp?: string,
): Promise<boolean> {
  const secretKey = process.env.TURNSTILE_SECRET_KEY;
  if (!secretKey) {
    console.error("[turnstile] TURNSTILE_SECRET_KEY not configured");
    return false;
  }

  const body = new URLSearchParams({ secret: secretKey, response: token });
  if (remoteIp) body.set("remoteip", remoteIp);

  const res = await fetch(
    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
    { method: "POST", body },
  );

  if (!res.ok) return false;
  const data: { success: boolean } = await res.json();
  return data.success;
}
