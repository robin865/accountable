import { expect, test } from "@playwright/test";

const ALL_SECTION_ROUTES = [
  "/",
  "/organizations",
  "/contacts",
  "/deals",
  "/pipeline",
  "/activities",
];

test.describe("Dark mode toggle and persistence", () => {
  test("defaults to light mode even with dark OS color scheme, toggles across sections, and persists across reload", async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({
      baseURL,
      viewport: { width: 1440, height: 900 },
      colorScheme: "dark",
    });
    const page = await context.newPage();

    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    try {
      // 1. Fresh context defaults to light mode despite OS dark colorScheme
      await page.goto("/");
      await expect(
        page.getByRole("heading", { name: "Dashboard" }),
      ).toBeVisible();

      const initialTheme = await page.evaluate(
        () => document.documentElement.dataset.theme ?? null,
      );
      expect(initialTheme).not.toBe("dark");

      const lightBodyBg = await page.evaluate(
        () => getComputedStyle(document.body).backgroundColor,
      );
      expect(lightBodyBg).toBe("rgb(240, 244, 245)");

      // 2. Toggle is visible in the left command rail footer across all six sections
      for (const route of ALL_SECTION_ROUTES) {
        await page.goto(route);
        const railToggle = page
          .locator(".command-rail .rail-footer")
          .getByRole("button", { name: "Dark mode" });
        await expect(railToggle).toBeVisible();
      }

      // 3. Switch to dark mode on Dashboard and verify computed tokens, charts, and dialogs
      await page.goto("/");
      await page
        .locator(".command-rail .rail-footer")
        .getByRole("button", { name: "Dark mode" })
        .click();

      const lightModeToggle = page
        .locator(".command-rail .rail-footer")
        .getByRole("button", { name: "Light mode" });
      await expect(lightModeToggle).toBeVisible();

      await expect(page.locator(".recharts-wrapper")).toHaveCount(2);
      await expect(
        page.locator(".recharts-cartesian-grid-horizontal line").first(),
      ).toBeAttached();

      const darkStyles = await page.evaluate(() => ({
        theme: document.documentElement.dataset.theme ?? null,
        stored: window.localStorage.getItem("accountable-theme"),
        bodyBg: getComputedStyle(document.body).backgroundColor,
        bodyColor: getComputedStyle(document.body).color,
        panelBg: getComputedStyle(document.querySelector(".panel")!)
          .backgroundColor,
        railBg: getComputedStyle(document.querySelector(".command-rail")!)
          .backgroundColor,
        emphasisBg: getComputedStyle(
          document.querySelector(".bento-tile.emphasis")!,
        ).backgroundColor,
        chartGridStroke: getComputedStyle(
          document.querySelector(".recharts-cartesian-grid-horizontal line")!,
        ).stroke,
      }));

      expect(darkStyles.theme).toBe("dark");
      expect(darkStyles.stored).toBe("dark");
      expect(darkStyles.bodyBg).toBe("rgb(4, 35, 46)");
      expect(darkStyles.bodyColor).toBe("rgb(205, 216, 219)");
      expect(darkStyles.panelBg).toBe("rgb(0, 0, 0)");
      expect(darkStyles.railBg).toBe("rgb(7, 59, 76)");
      expect(darkStyles.emphasisBg).toBe("rgb(7, 59, 76)");
      expect(darkStyles.chartGridStroke).toBe("rgb(22, 58, 71)");
      await expect(page.locator(".recharts-wrapper")).toHaveCount(2);

      // Verify modal and delete confirmation dialog render with dark elevated tokens
      await page.goto("/organizations");
      await page.getByRole("button", { name: "Add organization" }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      const modalBg = await page.evaluate(
        () =>
          getComputedStyle(document.querySelector(".modal-card")!)
            .backgroundColor,
      );
      expect(modalBg).toBe("rgb(8, 20, 25)");
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toBeHidden();

      await page
        .getByRole("button", { name: /^Delete / })
        .first()
        .click();
      await expect(
        page.getByRole("dialog", { name: "Delete organization" }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Cancel" }).click();

      // 4. Reload on Dashboard and Pipeline: inline pre-paint script applies dark mode before React mounts
      await page.goto("/");
      let releaseMain!: () => void;
      const mainReleased = new Promise<void>((resolve) => {
        releaseMain = resolve;
      });
      await page.route("**/src/main.tsx*", async (route) => {
        await mainReleased;
        await route.continue();
      });

      const reloadPromise = page.reload({ waitUntil: "commit" });
      try {
        await page.waitForSelector("#root", { state: "attached" });
        const prePaint = await page.evaluate(() => ({
          theme: document.documentElement.dataset.theme ?? null,
          rootChildren: document.getElementById("root")?.childElementCount ?? -1,
        }));
        expect(prePaint).toEqual({ theme: "dark", rootChildren: 0 });
      } finally {
        releaseMain();
      }
      await reloadPromise;
      await page.unroute("**/src/main.tsx*");

      await expect(
        page.getByRole("heading", { name: "Dashboard" }),
      ).toBeVisible();
      await expect(
        page
          .locator(".command-rail .rail-footer")
          .getByRole("button", { name: "Light mode" }),
      ).toBeVisible();

      const afterReloadDash = await page.evaluate(() => ({
        theme: document.documentElement.dataset.theme ?? null,
        stored: window.localStorage.getItem("accountable-theme"),
        bodyBg: getComputedStyle(document.body).backgroundColor,
        panelBg: getComputedStyle(document.querySelector(".panel")!)
          .backgroundColor,
      }));
      expect(afterReloadDash).toEqual({
        theme: "dark",
        stored: "dark",
        bodyBg: "rgb(4, 35, 46)",
        panelBg: "rgb(0, 0, 0)",
      });

      await page.goto("/pipeline");
      await expect(
        page.getByRole("heading", { name: "Pipeline" }),
      ).toBeVisible();
      await expect(page.locator(".deal-card").first()).toBeVisible();
      const pipelineDark = await page.evaluate(() => ({
        theme: document.documentElement.dataset.theme ?? null,
        bodyBg: getComputedStyle(document.body).backgroundColor,
        trayBg: getComputedStyle(document.querySelector(".pipeline-column")!)
          .backgroundColor,
        cardBg: getComputedStyle(document.querySelector(".deal-card")!)
          .backgroundColor,
      }));
      expect(pipelineDark).toEqual({
        theme: "dark",
        bodyBg: "rgb(4, 35, 46)",
        trayBg: "rgb(9, 46, 59)",
        cardBg: "rgb(0, 0, 0)",
      });

      // 5. Toggle back to light mode, reload, and verify light mode is remembered
      await page
        .locator(".command-rail .rail-footer")
        .getByRole("button", { name: "Light mode" })
        .click();
      await expect(
        page
          .locator(".command-rail .rail-footer")
          .getByRole("button", { name: "Dark mode" }),
      ).toBeVisible();

      await page.reload();
      await expect(
        page.getByRole("heading", { name: "Pipeline" }),
      ).toBeVisible();
      await expect(page.locator(".deal-card").first()).toBeVisible();

      const afterReloadLight = await page.evaluate(() => ({
        theme: document.documentElement.dataset.theme ?? null,
        stored: window.localStorage.getItem("accountable-theme"),
        bodyBg: getComputedStyle(document.body).backgroundColor,
        trayBg: getComputedStyle(document.querySelector(".pipeline-column")!)
          .backgroundColor,
        cardBg: getComputedStyle(document.querySelector(".deal-card")!)
          .backgroundColor,
      }));
      expect(afterReloadLight).toEqual({
        theme: null,
        stored: "light",
        bodyBg: "rgb(240, 244, 245)",
        trayBg: "rgb(230, 238, 240)",
        cardBg: "rgb(255, 255, 255)",
      });

      expect(consoleErrors).toEqual([]);
    } finally {
      await context.close();
    }
  });
});
