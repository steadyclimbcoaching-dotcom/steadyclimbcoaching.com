import crypto from "node:crypto";
import type { Page } from "@playwright/test";

// Feature specs start already signed in: the two-step sign-in itself is
// covered end to end by admin-mfa.spec.ts (and every branch of it by
// src/app/api/admin/login/route.test.ts), and replaying real authenticator
// codes across specs would trip the one-use-per-code rule. Mirrors
// createSessionToken in src/lib/adminAuth.ts — keep the two in step.
export async function signInAs(page: Page, role: "client" | "agency") {
  const expires = String(Date.now() + 60 * 60_000);
  const sig = crypto
    .createHmac("sha256", process.env.ADMIN_SESSION_SECRET!)
    .update(`mfa1:${role}.${expires}`)
    .digest("hex");
  await page.context().addCookies([{ name: "admin_session", value: `${role}.${expires}.${sig}`, url: "http://localhost:3100" }]);
  await page.goto("/admin");
}
