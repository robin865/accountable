import { expect, test } from "@playwright/test";

test.describe("Cascade and unlink deletion rules", () => {
  test("confirms exact counts, unlinks deal on contact delete, and cascades on organization delete", async ({
    page,
  }) => {
    // Setup fresh Org -> Contact -> Deal -> dual-linked Activity
    await page.goto("/organizations");
    await page.getByRole("button", { name: "Add organization" }).click();
    await page.getByLabel("Name").fill("DeleteTest Corp");
    await page.getByRole("dialog").getByRole("button", { name: "Add organization" }).click();
    await page.getByRole("link", { name: "DeleteTest Corp" }).click();

    await page.getByRole("button", { name: "Add contact" }).click();
    await page.getByLabel("Name").fill("Temp Contact");
    await page.getByRole("dialog").getByRole("button", { name: "Add contact" }).click();

    await page.getByRole("button", { name: "Add deal" }).click();
    await page.getByLabel("Name").fill("Surviving Deal");
    await page.getByLabel("Main contact").selectOption({ label: "Temp Contact" });
    await page.getByLabel("Value (USD)").fill("15000");
    await page.getByRole("dialog").getByRole("button", { name: "Add deal" }).click();

    // Log a dual-linked activity on the deal (pre-linked to Temp Contact)
    await page.getByRole("link", { name: "Surviving Deal" }).click();
    await page.getByRole("button", { name: "Log activity" }).click();
    await page.getByLabel("Description").fill("Dual-linked kickoff call");
    await page.getByRole("dialog").getByRole("button", { name: "Log activity" }).click();
    await expect(page.getByText("Dual-linked kickoff call")).toBeVisible();

    // Delete Temp Contact -> should unlink Surviving Deal and keep Dual-linked activity
    await page.getByRole("link", { name: "Temp Contact" }).first().click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(
      page.getByText(/unlink 1 deal.*delete 0 contact-only activities.*keep 1 shared activity/i)
    ).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();

    // Verify Surviving Deal still exists with No main contact and keeps the activity
    await page
      .getByRole("navigation", { name: "Primary" })
      .getByRole("link", { name: "Deals", exact: true })
      .click();
    await page.getByRole("link", { name: "Surviving Deal" }).click();
    await expect(
      page.locator(".meta-list > div", { hasText: "Main contact" }).getByText("None")
    ).toBeVisible();
    await expect(page.getByText("Dual-linked kickoff call")).toBeVisible();

    // Now delete DeleteTest Corp -> cascades to Surviving Deal and its activity
    await page.getByRole("link", { name: "DeleteTest Corp" }).click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(
      page.getByText(/also delete 0 contacts, 1 deal, and 1 activity/i)
    ).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();

    await expect(page).toHaveURL(/\/organizations$/);
    await expect(page.getByRole("link", { name: "DeleteTest Corp" })).toHaveCount(0);
  });
});
