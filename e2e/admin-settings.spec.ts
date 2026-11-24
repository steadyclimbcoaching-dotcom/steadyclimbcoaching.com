import { expect, test } from "@playwright/test";
import { signInAs } from "./adminSession";


test.describe("admin settings", () => {
  test("agency can save a pixel ID, and a malformed one is rejected", async ({ page }) => {
    await signInAs(page, "agency");
    await page.getByRole("link", { name: "Settings" }).click();
    await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();

    const meta = page.getByLabel("Meta (Facebook/Instagram) Pixel ID");
    await meta.fill("not-a-pixel");
    await page.getByRole("button", { name: "Save pixels" }).click();
    await expect(page.getByText("Fix the highlighted IDs and save again.")).toBeVisible();

    await meta.fill("2000000000000002");
    await page.getByRole("button", { name: "Save pixels" }).click();
    await expect(page.getByText(/Saved — live on the site/)).toBeVisible();

    // The public config now serves the saved value over the env fallback.
    const res = await page.request.get("/api/marketing-config");
    expect((await res.json()).ids.meta).toBe("2000000000000002");

    // Leave the DB as found: clearing falls back to the env-configured ID.
    await meta.fill("");
    await page.getByRole("button", { name: "Save pixels" }).click();
    await expect(page.getByText(/Saved — live on the site/)).toBeVisible();
  });

  test("client role has no Settings link and can't reach the page or its API", async ({ page }) => {
    await signInAs(page, "client");
    await expect(page.getByRole("link", { name: "Settings" })).toHaveCount(0);
    await page.goto("/admin/settings");
    await expect(page).toHaveURL(/\/admin$/);
    const res = await page.request.put("/api/admin/settings/pixels", { data: { ids: { meta: "2000000000000002" } } });
    expect(res.status()).toBe(401);
  });
});
