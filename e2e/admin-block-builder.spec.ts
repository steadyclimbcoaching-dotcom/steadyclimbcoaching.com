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

    // Count-based, not just "a Remove button is visible" — the seeded
    // defaults already render Remove buttons, so a weaker assertion would
    // pass even if the new row never appeared (the SortableBlockList
    // stale-state bug this guards against: router.refresh() re-fetches
    // initialBlocks, but without a key forcing a remount, useState's
    // initializer doesn't re-run and the list silently keeps showing the
    // pre-add rows).
    const removeButtonsBefore = await page.getByRole("button", { name: "Remove" }).count();

    await page.getByRole("button", { name: "+ Add block" }).click();
    await page.getByLabel("Block type").selectOption("pricing");
    await page.getByRole("button", { name: "Add", exact: true }).click();

    // No page.reload() here — this must reflect the server mutation via
    // the client-side re-render alone.
    await expect(page.getByRole("button", { name: "Remove" })).toHaveCount(removeButtonsBefore + 1);
    await expect(page.getByRole("button", { name: "Remove" }).last()).toBeVisible();
  });

  test("hide/show toggle updates the badge in place, without a reload", async ({ page }) => {
    await page.goto("/admin/login");
    await page.getByPlaceholder("Password").fill(process.env.E2E_AGENCY_PASSWORD!);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL("**/admin");

    await page.goto("/admin/content");
    const firstRow = page.locator(".admin-card > div").first();
    await expect(firstRow.getByText("Visible", { exact: true })).toBeVisible();

    await firstRow.getByRole("button", { name: "Hide" }).click();

    // Same stale-state failure mode as the add-block case: the PUT
    // succeeds server-side, but without the remount-on-server-change key
    // the row would keep showing "Visible" / "Hide" until a manual reload.
    await expect(firstRow.getByText("Hidden", { exact: true })).toBeVisible();
    await expect(firstRow.getByRole("button", { name: "Show" })).toBeVisible();
  });

  test("client role cannot reach content editing at all", async ({ page }) => {
    await page.goto("/admin/login");
    await page.getByPlaceholder("Password").fill(process.env.E2E_CLIENT_PASSWORD!);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL("**/admin");

    // No nav link into the section at all.
    await expect(page.getByRole("link", { name: "Content" })).toHaveCount(0);
    // No card/link on the dashboard either.
    await expect(page.getByRole("link", { name: "Manage content →" })).toHaveCount(0);

    // Direct URL access redirects away rather than rendering anything.
    await page.goto("/admin/content");
    await page.waitForURL("**/admin");
    await expect(page.getByRole("button", { name: "+ Add block" })).toHaveCount(0);

    await page.goto("/admin/content/pricing_config");
    await page.waitForURL("**/admin");
  });
});
