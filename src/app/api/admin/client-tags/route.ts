import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAuthorizedAdminRequest } from "@/lib/adminAuth";
import { TagError, addTag, removeTag } from "@/lib/clientTags";

export const runtime = "nodejs";

// Richard's labels on a client (the VIP star and his own tags). Both admin
// roles: his own record-keeping, like notes.
const bodySchema = z.object({
  email: z.email(),
  tag: z.string().min(1).max(64),
});

async function handle(req: NextRequest, action: "add" | "remove") {
  if (!isAuthorizedAdminRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid request" }, { status: 400 });
  try {
    const tags =
      action === "add"
        ? await addTag(parsed.data.email, parsed.data.tag)
        : await removeTag(parsed.data.email, parsed.data.tag);
    return NextResponse.json({ tags });
  } catch (err) {
    if (err instanceof TagError) return NextResponse.json({ error: err.message }, { status: 400 });
    throw err;
  }
}

export const POST = (req: NextRequest) => handle(req, "add");
export const DELETE = (req: NextRequest) => handle(req, "remove");
