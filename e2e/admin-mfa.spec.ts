import { expect, test } from "@playwright/test";
import { base32Decode, hotp, timeStep } from "../src/lib/totp";

// The real two-step sign-in, in the browser: first sign-in sets up the
// authenticator and shows backup codes; the next one asks for a code.
// global-setup.ts clears enrollments, so this always starts from setup.
test.describe("admin two-step sign-in", () => {
  test("agency sets up an authenticator, then signs in with a code", async ({ page, context }) => {
    await page.goto("/admin/login");
    await page.getByPlaceholder("Password").fill(process.env.E2E_AGENCY_PASSWORD!);
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page.getByRole("heading", { name: "Set up two-step sign-in" })).toBeVisible();
    await expect(page.getByRole("img", { name: /QR code/ })).toBeVisible();
    const secret = (await page.locator("code").innerText()).replace(/\s/g, "");
    const key = base32Decode(secret);
    const setupStep = timeStep(Date.now());

    await page.getByPlaceholder("123456").fill(hotp(key, setupStep));
    await page.getByRole("button", { name: "Continue" }).click();

    await expect(page.getByRole("heading", { name: "Save your backup codes" })).toBeVisible();
    await expect(page.locator("ul li")).toHaveCount(8);
    const continueButton = page.getByRole("button", { name: "Continue to dashboard" });
    await expect(continueButton).toBeDisabled();
    await page.getByLabel("I’ve saved these codes somewhere safe.").check();
    await continueButton.click();
    await page.waitForURL("**/admin");

    // Second sign-in: the code step, not setup.
    await context.clearCookies();
    await page.goto("/admin/login");
    await page.getByPlaceholder("Password").fill(process.env.E2E_AGENCY_PASSWORD!);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("heading", { name: "Enter your code" })).toBeVisible();

    await page.getByPlaceholder("123456 or backup code").fill("000000");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByText("That code didn't work.")).toBeVisible();

    // The setup code's step is spent; the next step is still within the drift window.
    await page.getByPlaceholder("123456 or backup code").fill(hotp(key, setupStep + 1));
    await page.getByRole("button", { name: "Continue" }).click();
    await page.waitForURL("**/admin");
  });

  test("a password alone never reaches the dashboard", async ({ page }) => {
    await page.goto("/admin/login");
    await page.getByPlaceholder("Password").fill(process.env.E2E_CLIENT_PASSWORD!);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("heading", { name: "Set up two-step sign-in" })).toBeVisible();
    await page.goto("/admin");
    await page.waitForURL("**/admin/login");
  });
});
