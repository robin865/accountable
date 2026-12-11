import { expect, test } from "@playwright/test";

test.describe("Activities, timelines, and inline Dashboard follow-ups", () => {
  test("logs deal follow-up, shows on deal and main contact timelines, and completes inline on Dashboard", async ({
    page,
  }) => {
    await page.goto("/deals");
    await page.getByRole("link", { name: "Annual Grid Platform" }).click();

    // Log a follow-up activity on Annual Grid Platform (main contact: David Okafor)
    await page.getByRole("button", { name: "Log activity" }).click();
    await page.getByLabel("Type").selectOption("call");
    await page.getByLabel("Description").fill("Confirm grid onboarding date");
    await page.getByLabel("Follow-up date").fill("2027-03-01");
    await page.getByRole("dialog").getByRole("button", { name: "Log activity" }).click();

    await expect(page.getByText("Confirm grid onboarding date")).toBeVisible();

    // Stage change entry on deal timeline has no edit/delete button
    const stageRow = page
      .locator(".tl-row", { hasText: "Moved from Proposal to Negotiation" })
      .first();
    await expect(stageRow).toBeVisible();
    await expect(stageRow.getByRole("button", { name: "Edit activity" })).toHaveCount(0);
    await expect(stageRow.getByRole("button", { name: "Delete activity" })).toHaveCount(0);

    // Appears on main contact's timeline too
    await page.getByRole("link", { name: "David Okafor" }).first().click();
    await expect(page.getByText("Confirm grid onboarding date")).toBeVisible();

    // Shows on Dashboard open follow-ups and can be marked done inline
    await page.goto("/");
    const beforeCount = Number(
      await page.getByTestId("kpi-open-followups").textContent()
    );
    const followUpCell = page.getByRole("cell", {
      name: "Confirm grid onboarding date",
      exact: true,
    });
    await expect(followUpCell).toBeVisible();

    await page
      .getByRole("button", { name: 'Mark "Confirm grid onboarding date" done' })
      .click();

    await expect(followUpCell).toHaveCount(0);
    await expect(page.getByTestId("kpi-open-followups")).toHaveText(
      String(beforeCount - 1)
    );

    // Edit and delete a user activity on the deal timeline and verify persistence
    await page.goto("/deals");
    await page.getByRole("link", { name: "Annual Grid Platform" }).click();
    const loggedRow = page
      .locator(".tl-row", { hasText: "Confirm grid onboarding date" })
      .first();
    await expect(loggedRow).toBeVisible();

    await loggedRow.getByRole("button", { name: "Edit activity" }).click();
    await page.getByLabel("Description").fill("Confirmed grid onboarding for Q2");
    await page.getByRole("dialog").getByRole("button", { name: "Save changes" }).click();

    await expect(page.getByText("Confirmed grid onboarding for Q2")).toBeVisible();
    await page.reload();
    await expect(page.getByText("Confirmed grid onboarding for Q2")).toBeVisible();

    const editedRow = page
      .locator(".tl-row", { hasText: "Confirmed grid onboarding for Q2" })
      .first();
    await editedRow.getByRole("button", { name: "Delete activity" }).click();
    await expect(page.getByText("Confirmed grid onboarding for Q2")).toHaveCount(0);
    await page.reload();
    await expect(page.getByText("Confirmed grid onboarding for Q2")).toHaveCount(0);

    // Global search keyboard navigation: / -> query -> ArrowDown -> Enter
    await page.keyboard.press("/");
    const globalSearch = page.getByLabel("Global search");
    await expect(globalSearch).toBeFocused();
    await globalSearch.fill("Northstar");
    await expect(page.getByRole("listbox", { name: "Search results" })).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/organizations\/\d+/);
    await expect(page.getByRole("heading", { name: "Northstar Logistics" })).toBeVisible();
  });
});
