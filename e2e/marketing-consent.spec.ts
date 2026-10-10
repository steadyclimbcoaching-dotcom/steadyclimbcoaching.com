import { expect, test, type Page } from "@playwright/test";

// Fake pixel IDs are set in playwright.config.ts. Every vendor host is
// intercepted (and aborted — nothing leaves the machine), so the test can
// assert exactly when a tracking request is attempted.
const VENDOR_HOSTS = /googletagmanager\.com|facebook\.net|bat\.bing\.com|clarity\.ms|ads-twitter\.com|analytics\.tiktok\.com/;

async function recordVendorRequests(page: Page) {
  const seen: string[] = [];
  await page.route(VENDOR_HOSTS, (route) => {
    seen.push(new URL(route.request().url()).hostname);
    return route.abort();
  });
  return seen;
}

test.describe("ad pixel consent", () => {
  test("no tracking request is made until the visitor accepts", async ({ page }) => {
    const seen = await recordVendorRequests(page);
    await page.goto("/");
    const banner = page.getByRole("dialog", { name: "Cookie preferences" });
    await expect(banner).toBeVisible();
    await page.waitForTimeout(1000);
    expect(seen).toEqual([]);

    await banner.getByRole("button", { name: "Accept" }).click();
    await expect(banner).toBeHidden();
    await expect.poll(() => new Set(seen).size).toBe(6);
  });

  test("declining keeps every pixel off, also after a reload", async ({ page }) => {
    const seen = await recordVendorRequests(page);
    await page.goto("/");
    await page.getByRole("dialog", { name: "Cookie preferences" }).getByRole("button", { name: "Decline" }).click();
    await page.reload();
    await expect(page.getByRole("dialog", { name: "Cookie preferences" })).toHaveCount(0);
    await page.waitForTimeout(1000);
    expect(seen).toEqual([]);

    // The choice can be revisited from the footer.
    await page.getByRole("button", { name: "Cookie settings" }).click();
    await expect(page.getByRole("dialog", { name: "Cookie preferences" })).toBeVisible();
  });

  test("the admin never shows the banner or loads pixels", async ({ page }) => {
    const seen = await recordVendorRequests(page);
    await page.context().addCookies([{ name: "rp_marketing_consent", value: "granted", url: "http://localhost:3100" }]);
    await page.goto("/admin/login");
    await page.waitForTimeout(1000);
    await expect(page.getByRole("dialog", { name: "Cookie preferences" })).toHaveCount(0);
    expect(seen).toEqual([]);
  });
});
