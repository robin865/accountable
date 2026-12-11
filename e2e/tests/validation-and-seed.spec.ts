import { expect, test } from "@playwright/test";

test.describe("Empty states, inline validation, duplicate warnings, and Esc shortcut", () => {
  test("shows empty search state, validation error, duplicate warning, and closes modal on Esc", async ({
    page,
  }) => {
    await page.goto("/organizations");

    // No search match empty state
    await page.getByLabel("Search organizations").fill("no-such-org-xyz");
    await expect(page.getByText("No matching records")).toBeVisible();
    await page.getByLabel("Search organizations").fill("");

    // Inline validation + duplicate warning + Esc closes modal
    await page.getByRole("button", { name: "Add organization" }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Add organization" })
      .click();
    await expect(page.getByText("Organization name is required.")).toBeVisible();

    await page.getByLabel("Name").fill("  northstar logistics ");
    await expect(
      page.getByText(/An organization named "Northstar Logistics" already exists/i)
    ).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
});
