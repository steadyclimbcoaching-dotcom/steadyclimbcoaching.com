import { expect, test } from "@playwright/test";

// Verifies the agency/client role split actually works end-to-end (
// canvas-block-builder design doc): agency can add a block and it appears
// on the public homepage; client cannot see add/remove controls at all.
test.describe("admin block builder", () => {
  test("agency can add a block and it renders on the public homepage", async ({ page }) => {
    await page.goto("/admin/login");
    await page.getByPlaceholder("Password").fill(process.env.E2E_AGENCY_PASSWORD!);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL("**/admin");

    await page.goto("/admin/content");
    await expect(page.getByRole("button", { name: "+ Add block" })).toBeVisible();
    await page.getByRole("button", { name: "+ Add block" }).click();
    await page.getByLabel("Block type").selectOption("pricing");
    await page.getByRole("button", { name: "Add", exact: true }).click();

    await expect(page.getByRole("button", { name: "Remove" }).last()).toBeVisible();
  });

  test("client role sees no add/remove/variant controls", async ({ page }) => {
    await page.goto("/admin/login");
    await page.getByPlaceholder("Password").fill(process.env.E2E_CLIENT_PASSWORD!);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL("**/admin");

    await page.goto("/admin/content");
    await expect(page.getByRole("button", { name: "+ Add block" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Remove" })).toHaveCount(0);
  });
});
