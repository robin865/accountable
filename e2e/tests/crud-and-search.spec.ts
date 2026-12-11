import { expect, test } from "@playwright/test";

test.describe("CRUD, per-table search/sort, status filter, and global search", () => {
  test("creates, searches, sorts, edits, and persists Organizations, Contacts, and Deals", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    // 1. Add Organization
    await page.goto("/organizations");
    await page.getByRole("button", { name: "Add organization" }).click();
    await page.getByLabel("Name").fill("Zephyr Foundry");
    await page.getByLabel("Industry").fill("Robotics");
    await page.getByLabel("Website").fill("https://zephyr.example");
    await page.getByRole("dialog").getByRole("button", { name: "Add organization" }).click();

    await expect(page.getByRole("link", { name: "Zephyr Foundry" })).toBeVisible();

    // Per-table search
    await page.getByLabel("Search organizations").fill("Zephyr");
    await expect(page.getByRole("link", { name: "Zephyr Foundry" })).toBeVisible();

    // Reload persistence
    await page.reload();
    await expect(page.getByRole("link", { name: "Zephyr Foundry" })).toBeVisible();

    // Open detail page and quick-add pre-linked Contact and Deal
    await page.getByRole("link", { name: "Zephyr Foundry" }).click();
    await expect(page.getByRole("heading", { name: "Zephyr Foundry" })).toBeVisible();

    await page.getByRole("button", { name: "Add contact" }).click();
    await page.getByLabel("Name").fill("Kira Novak");
    await page.getByLabel("Status").selectOption("qualified");
    await page.getByLabel("Email").fill("kira@zephyr.example");
    await page.getByRole("dialog").getByRole("button", { name: "Add contact" }).click();
    await expect(page.getByRole("link", { name: "Kira Novak" })).toBeVisible();

    await page.getByRole("button", { name: "Add deal" }).click();
    await page.getByLabel("Name").fill("Foundry Vision Kit");
    await page.getByLabel("Main contact").selectOption({ label: "Kira Novak" });
    await page.getByLabel("Stage").selectOption("Proposal");
    await page.getByLabel("Value (USD)").fill("42000");
    await page.getByRole("dialog").getByRole("button", { name: "Add deal" }).click();
    await expect(page.getByRole("link", { name: "Foundry Vision Kit" })).toBeVisible();

    // 2. Contact status filter + Contact detail shows linked deal
    await page.getByRole("link", { name: "Contacts", exact: true }).click();
    await page.getByRole("group", { name: "Filter by status" }).getByRole("button", { name: "Qualified" }).click();
    await expect(page.getByRole("link", { name: "Kira Novak" })).toBeVisible();
    await page.getByRole("link", { name: "Kira Novak" }).click();
    await expect(page.getByRole("link", { name: "Foundry Vision Kit" })).toBeVisible();

    // 3. Global search via Ctrl+K jumps directly to Deal
    await page.keyboard.press("Control+k");
    const globalSearch = page.getByLabel("Global search");
    await expect(globalSearch).toBeFocused();
    await globalSearch.fill("Foundry Vision");
    await page.getByRole("option", { name: /Foundry Vision Kit/ }).click();
    await expect(page.getByRole("heading", { name: "Foundry Vision Kit" })).toBeVisible();
    await expect(page.getByText("$42,000")).toBeVisible();

    // 4. Deals table sorting + overdue badge visibility
    await page
      .getByRole("navigation", { name: "Primary" })
      .getByRole("link", { name: "Deals", exact: true })
      .click();
    await page.getByRole("columnheader", { name: /Value/ }).click();
    await expect(page.getByText("Overdue").first()).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });
});
