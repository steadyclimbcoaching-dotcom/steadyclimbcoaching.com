import { expect, test, type Page } from "@playwright/test";

async function signIn(page: Page, password: string) {
  await page.goto("/admin/login");
  await page.getByPlaceholder("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/admin");
}

test.describe("questionnaire builder", () => {
  test("agency adds a custom question and it appears on the public form", async ({ page }) => {
    await signIn(page, process.env.E2E_AGENCY_PASSWORD!);
    await page.goto("/admin/content/questionnaire");
    await page.getByRole("button", { name: "Add question" }).click();
    const label = "E2E — favourite training day?";
    await page.getByLabel("Question").last().fill(label);
    await page.getByRole("button", { name: "Save questionnaire" }).click();
    await expect(page.getByText("Saved — live on the questionnaire now.")).toBeVisible();

    await page.goto("/questionnaire");
    await expect(page.getByLabel(`${label} (optional)`)).toBeVisible();

    // Clean up: delete it again so other runs start from the defaults.
    await page.goto("/admin/content/questionnaire");
    await page.getByRole("button", { name: "Delete question" }).last().click();
    await page.getByRole("button", { name: "Save questionnaire" }).click();
    await expect(page.getByText("Saved — live on the questionnaire now.")).toBeVisible();
  });

  test("the client role can't open the question editor", async ({ page }) => {
    await signIn(page, process.env.E2E_CLIENT_PASSWORD!);
    await page.goto("/admin/content/questionnaire");
    await expect(page).toHaveURL(/\/admin$/);
  });
});
