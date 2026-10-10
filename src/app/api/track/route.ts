import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { funnelEvents } from "@/lib/db/schema";
import { isLikelyBot } from "@/lib/botFilter";

const EVENT_TYPES = [
  "visitor",
  "booking_started",
  "booking_completed",
  "questionnaire_submitted",
  "checkout_started",
  "checkout_completed",
  "chatbot_email_captured",
] as const;

const bodySchema = z.object({
  eventType: z.enum(EVENT_TYPES),
  sessionId: z.string().min(1).max(128),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

// Website-only funnel analytics (Admin Dashboard, prompt.md). Bot-filtered
// server-side before insertion — see lib/botFilter.ts.
export async function POST(req: NextRequest) {
  const userAgent = req.headers.get("user-agent");
  if (isLikelyBot(userAgent)) {
    // Not an error — just don't record it. Still 204 so the beacon caller
    // doesn't retry.
    return new NextResponse(null, { status: 204 });
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid payload" }, { status: 400 });
  }
  // Public, unauthenticated endpoint — cap what a caller can make us store.
  if (parsed.data.metadata && JSON.stringify(parsed.data.metadata).length > 1000) {
    return NextResponse.json({ error: "metadata too large" }, { status: 400 });
  }

  await db.insert(funnelEvents).values({
    eventType: parsed.data.eventType,
    sessionId: parsed.data.sessionId,
    metadata: parsed.data.metadata ?? null,
  });

  return new NextResponse(null, { status: 204 });
}
