import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAuthorizedAdminRequest } from "@/lib/adminAuth";
import { MAX_GOAL_CENTS, saveIncomeGoalCents } from "@/lib/incomeGoal";

export const runtime = "nodejs";

// Richard's monthly income goal, set from the dashboard. Both admin roles.
// null clears it.
const bodySchema = z.object({
  goalCents: z.number().int().positive().max(MAX_GOAL_CENTS).nullable(),
});

export async function PUT(req: NextRequest) {
  if (!isAuthorizedAdminRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter an amount between $1 and $1,000,000." }, { status: 400 });
  }
  await saveIncomeGoalCents(parsed.data.goalCents);
  return NextResponse.json({ success: true });
}
