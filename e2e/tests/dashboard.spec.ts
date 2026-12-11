import { expect, test } from "@playwright/test";

test.describe("Dashboard (offline, seeded, responsive desktop)", () => {
  test("lands on Dashboard with sample data, zero external requests, and zero console errors", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const externalRequests: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));
    page.on("request", (req) => {
      const url = req.url();
      if (
        !url.startsWith("http://127.0.0.1") &&
        !url.startsWith("http://localhost") &&
        !url.startsWith("data:")
      ) {
        externalRequests.push(url);
      }
    });

    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
    await expect(page.getByText("Sales funnel by stage")).toBeVisible();
    await expect(page.getByText("Expected open revenue")).toBeVisible();
    await expect(page.getByText("Monthly revenue won")).toBeVisible();
    await expect(page.getByText("Deals won by month")).toBeVisible();
    await expect(page.getByText("Open follow-ups", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Recent activity")).toBeVisible();

    // Verify live KPI data matches API and Recharts SVGs are present
    const apiDash = await page.request.get("/api/dashboard");
    const dashJson = await apiDash.json();
    const expectedOpen = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(dashJson.kpis.open_pipeline_value);
    await expect(page.getByText(expectedOpen).first()).toBeVisible();
    await expect(page.locator(".recharts-wrapper")).toHaveCount(2);

    // Zero horizontal overflow at 1440px and 1280px
    const overflow1440 = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(overflow1440).toBe(false);

    await page.setViewportSize({ width: 1280, height: 800 });
    const overflow1280 = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(overflow1280).toBe(false);

    // Zero console errors across all six sections and detail views
    for (const route of [
      "/organizations",
      "/organizations/1",
      "/contacts",
      "/contacts/1",
      "/deals",
      "/deals/1",
      "/pipeline",
      "/activities",
    ]) {
      await page.goto(route);
      await expect(page.locator("h1")).toBeVisible();
    }

    expect(externalRequests).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
