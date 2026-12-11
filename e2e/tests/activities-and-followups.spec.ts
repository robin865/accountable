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

  test("shows rolled-up organization timeline and supports global Activities log filtering", async ({
    page,
  }) => {
    // Open Northstar Logistics and verify rolled-up timeline across its contacts & deals
    await page.goto("/organizations");
    await page.getByRole("link", { name: "Northstar Logistics" }).click();
    await expect(
      page.getByRole("heading", { name: "Activity timeline" })
    ).toBeVisible();
    await expect(
      page.getByText("Procurement prefers annual billing starting January")
    ).toBeVisible();
    await expect(page.getByText("Moved from Negotiation to Won")).toBeVisible();

    // Log a new activity directly from Organization Detail page
    await page.getByRole("button", { name: "Log activity" }).click();
    await page.getByLabel("Type").selectOption("call");
    await page.getByLabel("Description").fill("Org-level quarterly logistics check-in");
    await page.getByLabel("Contact").selectOption({ label: "Elena Vasquez" });
    await page.getByLabel("Follow-up date").fill("2027-04-10");
    await page.getByRole("dialog").getByRole("button", { name: "Log activity" }).click();

    await expect(
      page.getByText("Org-level quarterly logistics check-in")
    ).toBeVisible();

    // Jump to global Activities via Dashboard "View all" link
    await page.goto("/");
    await page.getByRole("link", { name: "View all" }).click();
    await expect(page).toHaveURL(/\/activities$/);
    await expect(page.getByRole("heading", { name: "Activities" })).toBeVisible();
    await expect(
      page.getByText("Org-level quarterly logistics check-in")
    ).toBeVisible();

    // Filter by type, organization, follow-up status, and search query
    await page
      .getByRole("group", { name: "Filter by type" })
      .getByRole("button", { name: "Call" })
      .click();
    await page
      .getByLabel("Filter by organization")
      .selectOption({ label: "Northstar Logistics" });
    await page
      .getByLabel("Filter by follow-up status")
      .selectOption("open");
    await page
      .getByLabel("Filter activities")
      .fill("quarterly logistics");

    await expect(page.getByTestId("activities-count")).toHaveText("1 activity");
    const row = page
      .locator(".tl-row", { hasText: "Org-level quarterly logistics check-in" })
      .first();
    await expect(row).toBeVisible();
    await expect(row.getByRole("link", { name: "Northstar Logistics" })).toBeVisible();

    // Clean up by deleting the test activity from the global Activities page
    await row.getByRole("button", { name: "Delete activity" }).click();
    await expect(page.getByText("No matching activities")).toBeVisible();
  });
});
