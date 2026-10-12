import { expect, test } from "@playwright/test";
import { signInAs } from "./adminSession";


test.describe("questionnaire builder", () => {
  test("agency adds a custom question and it appears on the public form", async ({ page }) => {
    await signInAs(page, "agency");
    await page.goto("/admin/questionnaires/edit");
    await page.getByRole("button", { name: "Add question" }).click();
    const label = "E2E — favourite training day?";
    await page.getByLabel("Question").last().fill(label);
    await page.getByRole("button", { name: "Save questionnaire" }).click();
    await expect(page.getByText("Saved — live on the questionnaire now.")).toBeVisible();

    await page.goto("/questionnaire");
    await expect(page.getByLabel(`${label} (optional)`)).toBeVisible();

    // Clean up: delete it again so other runs start from the defaults.
    await page.goto("/admin/questionnaires/edit");
    await page.getByRole("button", { name: "Delete question" }).last().click();
    await page.getByRole("button", { name: "Save questionnaire" }).click();
    await expect(page.getByText("Saved — live on the questionnaire now.")).toBeVisible();
  });

  test("the client role (Richard) can open the question editor from Questionnaires", async ({ page }) => {
    await signInAs(page, "client");
    await page.goto("/admin/questionnaires");
    await page.getByRole("link", { name: "Edit questions" }).click();
    await expect(page.getByRole("heading", { name: "Pre-session questionnaire" })).toBeVisible();
    await expect(page.getByLabel("Title")).toHaveValue(/.+/);
    // Site builder + Settings stay hidden from his login.
    await expect(page.getByRole("link", { name: "Content" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Settings" })).toHaveCount(0);
  });

  test("the client role (Richard) can manage availability", async ({ page }) => {
    await signInAs(page, "client");
    await page.getByRole("link", { name: "Availability", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Availability" })).toBeVisible();
    await expect(page.getByText("TRAINER_TIMEZONE")).toHaveCount(0);
    page.on("dialog", (d) => d.accept()); // "Remove these hours?" confirm
    const before = await page.getByRole("button", { name: "Remove" }).count();
    await page.getByRole("button", { name: "Add hours" }).click();
    await expect(page.getByRole("button", { name: "Remove" })).toHaveCount(before + 1);
    await page.getByRole("button", { name: "Remove" }).last().click();
    await expect(page.getByRole("button", { name: "Remove" })).toHaveCount(before);
  });
});
