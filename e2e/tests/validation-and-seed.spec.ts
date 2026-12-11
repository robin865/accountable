import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const repoRoot = path.resolve(__dirname, "../..");

test.describe("Empty states, inline validation, duplicate warnings, Esc shortcut, and seed reset", () => {
  test("shows empty search state, validation errors, duplicate org/email warnings, Esc close, and npm run seed reset", async ({
    page,
  }) => {
    await page.goto("/organizations");

    // No search match empty state
    await page.getByLabel("Search organizations").fill("no-such-org-xyz");
    await expect(page.getByText("No matching records")).toBeVisible();
    await page.getByLabel("Search organizations").fill("");

    // Inline validation (required name + unsafe website URL) + duplicate warning + Esc closes modal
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

    await page.getByLabel("Website").fill("javascript:alert(1)");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Add organization" })
      .click();
    await expect(
      page.getByText("Website must be a valid http:// or https:// URL.")
    ).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // Duplicate contact email warning still allows saving
    await page.goto("/contacts");
    await page.getByRole("button", { name: "Add contact" }).click();
    await page.getByLabel("Name").fill("Elena Duplicate Test");
    await page
      .getByLabel("Email")
      .fill("  ELENA.VASQUEZ@NORTHSTARLOGISTICS.EXAMPLE ");
    await expect(
      page.getByText(/A contact with email "elena\.vasquez@northstarlogistics\.example"/i)
    ).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "Add contact" }).click();
    await expect(page.getByRole("link", { name: "Elena Duplicate Test" })).toBeVisible();

    // Create a custom marker organization, then verify `npm run seed` restores baseline data on isolated DB
    await page.goto("/organizations");
    await page.getByRole("button", { name: "Add organization" }).click();
    await page.getByLabel("Name").fill("SeedResetMarker Corp");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Add organization" })
      .click();
    await expect(page.getByRole("link", { name: "SeedResetMarker Corp" })).toBeVisible();

    const seedEnv: Record<string, string> = {};
    for (const [k, v] of Object.entries(process.env)) {
      if (v !== undefined && k !== "DATABASE_URL") {
        seedEnv[k] = v;
      }
    }
    expect(seedEnv.ACCOUNTABLE_E2E_DB_PATH).toBeTruthy();
    seedEnv.ACCOUNTABLE_DB_PATH = seedEnv.ACCOUNTABLE_E2E_DB_PATH;

    const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
    execFileSync(npmCmd, ["run", "seed"], {
      cwd: repoRoot,
      env: seedEnv,
      stdio: "pipe",
    });

    await page.reload();
    await expect(page.getByRole("link", { name: "SeedResetMarker Corp" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Northstar Logistics" })).toBeVisible();
  });
});
