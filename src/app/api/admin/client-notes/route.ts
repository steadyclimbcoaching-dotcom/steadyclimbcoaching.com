import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { clientNotes } from "@/lib/db/schema";
import { ADMIN_SESSION_COOKIE, getSessionRole } from "@/lib/adminAuth";

const bodySchema = z.object({
  email: z.email(),
  body: z.string().trim().min(1).max(5000),
});

// Adds a private note about a client. Both admin roles — this is Richard's
// own record-keeping, not site configuration.
export async function POST(req: NextRequest) {
  const role = getSessionRole(req.cookies.get(ADMIN_SESSION_COOKIE)?.value);
  if (!role) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "A note needs some text (max 5000 characters)." }, { status: 400 });

  const [note] = await db
    .insert(clientNotes)
    .values({ clientEmail: parsed.data.email.toLowerCase(), body: parsed.data.body, authorRole: role })
    .returning();
  return NextResponse.json({ note }, { status: 201 });
}
