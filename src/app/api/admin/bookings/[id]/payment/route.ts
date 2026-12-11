import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAuthorizedAdminRequest } from "@/lib/adminAuth";
import { markBookingPaidOffsite } from "@/lib/manualBooking";

const bodySchema = z.object({ amountCents: z.number().int().min(1).max(1_000_000) });

// Records money Richard collected outside the site for a booking he added
// as "not paid yet".
export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  if (!isAuthorizedAdminRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "invalid booking id" }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter an amount above $0." }, { status: 400 });
  }
  const result = await markBookingPaidOffsite(id, parsed.data.amountCents);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result);
}
