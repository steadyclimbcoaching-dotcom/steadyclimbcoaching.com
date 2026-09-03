import { expect, test } from "@playwright/test";

// The "one end-to-end test covering the full core-conversion flow" required
// by prompt.md's Cross-Cutting Requirements. Scoped to the free
// discovery-call flow (confirmed with the user) rather than driving
// Stripe's own hosted checkout page for the paid flow — the paid flow's
// webhook/confirmation logic is covered precisely by
// src/app/api/webhooks/stripe/route.test.ts instead. This test verifies the
// real user-facing path through the real database and the real
// Resend->SendGrid email fallback (against a local fake SendGrid — see
// e2e/fakeSendgrid.ts), independent of those internals.
test("visitor can request the free discovery call and sees the confirmation state", async ({ page }) => {
  await page.goto("/");

  await page.getByRole("button", { name: /Free Strategy Call/i }).click();

  await page.getByLabel("Your name").fill("Jordan Playwright");
  await page.getByLabel("Your email").fill("jordan.playwright@example.com");

  await page.getByRole("button", { name: /Email me open times/i }).click();

  await expect(page.getByText("Check your email.")).toBeVisible();
  await expect(
    page.getByText(/We just sent jordan\.playwright@example\.com a few open times/i),
  ).toBeVisible();
});
