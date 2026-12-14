import { expect, test, type Locator, type Page } from "@playwright/test";

async function dragCardToTarget(page: Page, source: Locator, target: Locator) {
  const srcBox = await source.boundingBox();
  const dstBox = await target.boundingBox();
  if (!srcBox || !dstBox) throw new Error("Missing bounding box for drag");

  await page.mouse.move(srcBox.x + srcBox.width / 2, srcBox.y + srcBox.height / 2);
  await page.mouse.down();
  // Move past dnd-kit 5px activation constraint in smooth steps
  await page.mouse.move(dstBox.x + dstBox.width / 2, dstBox.y + dstBox.height / 2, {
    steps: 16,
  });
  await page.waitForTimeout(120);
  await page.mouse.up();
}

test.describe("Pipeline six-column board drag-and-drop and quick-add", () => {
  test("quick-adds deal in stage, drags across columns, reorders within column, and persists across reload", async ({
    page,
  }) => {
    await page.goto("/pipeline");
    await expect(page.getByRole("heading", { name: "Pipeline" })).toBeVisible();
    await expect(page.getByTestId("col-expected-Won")).toContainText(/^Exp \$/);

    // Quick-add a deal directly into Proposal column
    await page.getByRole("button", { name: "Add deal in Proposal" }).click();
    await page.getByLabel("Name").fill("Pipeline Smoke Deal");
    await page.getByLabel("Organization").selectOption({ label: "Northstar Logistics" });
    await page.getByLabel("Value (USD)").fill("20000");
    await page.getByRole("dialog").getByRole("button", { name: "Add deal" }).click();

    const proposalCol = page.getByTestId("pipeline-col-Proposal");
    const newCard = proposalCol.locator("article", { hasText: "Pipeline Smoke Deal" });
    await expect(newCard).toBeVisible();
    await expect(newCard.getByText("50%")).toBeVisible();

    // Reorder within New column: drag bottom card (Fleet Route Pilot) onto top card (Warehouse Telemetry Rollout)
    const newCol = page.getByTestId("pipeline-col-New");
    const firstBefore = await newCol.locator("article").first().getAttribute("data-deal-name");
    const lastBefore = await newCol.locator("article").last().getAttribute("data-deal-name");
    expect(firstBefore).not.toBe(lastBefore);

    await dragCardToTarget(
      page,
      newCol.locator("article").last(),
      newCol.locator("article").first()
    );
    await expect(newCol.locator("article").first()).toHaveAttribute(
      "data-deal-name",
      lastBefore!
    );

    // Reload and confirm intra-column order persisted
    await page.reload();
    await expect(
      page.getByTestId("pipeline-col-New").locator("article").first()
    ).toHaveAttribute("data-deal-name", lastBefore!);

    // Drag top card of New into the empty bottom space below the last card of New -> moves to bottom & persists
    const newColAfterReload = page.getByTestId("pipeline-col-New");
    const topCard = newColAfterReload.locator("article").first();
    const bottomCard = newColAfterReload.locator("article").last();
    const topCardName = (await topCard.getAttribute("data-deal-name"))!;
    const topBox = (await topCard.boundingBox())!;
    const bottomBox = (await bottomCard.boundingBox())!;
    const colBox = (await newColAfterReload.boundingBox())!;
    const emptyBottomY = Math.min(
      bottomBox.y + bottomBox.height + 40,
      colBox.y + colBox.height - 10
    );
    await page.mouse.move(topBox.x + topBox.width / 2, topBox.y + topBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(colBox.x + colBox.width / 2, emptyBottomY, {
      steps: 16,
    });
    await page.waitForTimeout(120);
    await page.mouse.up();
    await expect(newColAfterReload.locator("article").last()).toHaveAttribute(
      "data-deal-name",
      topCardName
    );
    await page.reload();
    await expect(
      page.getByTestId("pipeline-col-New").locator("article").last()
    ).toHaveAttribute("data-deal-name", topCardName);

    // Drag Pipeline Smoke Deal from Proposal -> Won
    const openTotalBefore = await page.getByTestId("pipeline-open-total").textContent();
    const smokeCard = page
      .getByTestId("pipeline-col-Proposal")
      .locator("article", { hasText: "Pipeline Smoke Deal" });
    const wonCol = page.getByTestId("pipeline-col-Won");

    await dragCardToTarget(page, smokeCard, wonCol.locator("article").first());

    await expect(
      wonCol.locator("article", { hasText: "Pipeline Smoke Deal" })
    ).toBeVisible();
    await expect(
      wonCol.locator("article", { hasText: "Pipeline Smoke Deal" }).getByText("100%")
    ).toBeVisible();

    const openTotalAfter = await page.getByTestId("pipeline-open-total").textContent();
    expect(openTotalAfter).not.toBe(openTotalBefore);

    // Verify automatic read-only stage change appears on the Deal's timeline
    await wonCol.getByRole("link", { name: "Pipeline Smoke Deal" }).click();
    await expect(page.getByText("Moved from Proposal to Won")).toBeVisible();
  });

  test("reopens a Won deal preserving its close date and rolls back optimistic drag on API failure", async ({
    page,
  }) => {
    await page.goto("/pipeline");

    // 1. Drag a Won deal back to Negotiation -> probability updates to 75%, close_date is preserved
    const wonCol = page.getByTestId("pipeline-col-Won");
    const negCol = page.getByTestId("pipeline-col-Negotiation");
    const wonCard = wonCol.locator("article").first();
    const reopenedName = (await wonCard.getAttribute("data-deal-name"))!;
    const closeDateBefore = (await wonCard.locator(".card-row3 span").first().textContent())?.trim();
    expect(closeDateBefore).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    await dragCardToTarget(page, wonCard, negCol.locator("article").first());

    const reopenedCard = negCol.locator("article", { hasText: reopenedName });
    await expect(reopenedCard).toBeVisible();
    await expect(reopenedCard.getByText("75%")).toBeVisible();
    await expect(reopenedCard.getByText(closeDateBefore!)).toBeVisible();

    // 2. Simulate server 500 on /api/deals/*/move -> optimistic drag must roll back and show alert
    const newCol = page.getByTestId("pipeline-col-New");
    const propCol = page.getByTestId("pipeline-col-Proposal");
    const dealToFail = (await newCol.locator("article").first().getAttribute("data-deal-name"))!;
    const newCountBefore = await page.getByTestId("col-count-New").textContent();
    const propCountBefore = await page.getByTestId("col-count-Proposal").textContent();
    const openTotalBefore = await page.getByTestId("pipeline-open-total").textContent();

    await page.route("**/api/deals/*/move", async (route) => {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ detail: "Database temporarily busy" }),
      });
    });

    await dragCardToTarget(
      page,
      newCol.locator("article").first(),
      propCol.locator("article").first()
    );

    await expect(page.getByRole("alert")).toContainText("Database temporarily busy");
    await expect(newCol.locator("article", { hasText: dealToFail })).toBeVisible();
    await expect(propCol.locator("article", { hasText: dealToFail })).toHaveCount(0);
    await expect(page.getByTestId("col-count-New")).toHaveText(newCountBefore!);
    await expect(page.getByTestId("col-count-Proposal")).toHaveText(propCountBefore!);
    await expect(page.getByTestId("pipeline-open-total")).toHaveText(openTotalBefore!);

    await page.unroute("**/api/deals/*/move");

    // 3. Drag across columns and cancel with Escape -> restores original column and totals cleanly
    const dealToCancel = (await newCol.locator("article").first().getAttribute("data-deal-name"))!;
    const cancelSrc = newCol.locator("article").first();
    const cancelDst = propCol.locator("article").first();
    const srcBox = (await cancelSrc.boundingBox())!;
    const dstBox = (await cancelDst.boundingBox())!;
    await page.mouse.move(srcBox.x + srcBox.width / 2, srcBox.y + srcBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(dstBox.x + dstBox.width / 2, dstBox.y + dstBox.height / 2, {
      steps: 12,
    });
    await page.waitForTimeout(100);
    await page.keyboard.press("Escape");
    await page.mouse.up();

    await expect(newCol.locator("article", { hasText: dealToCancel })).toBeVisible();
    await expect(propCol.locator("article", { hasText: dealToCancel })).toHaveCount(0);
    await expect(page.getByTestId("col-count-New")).toHaveText(newCountBefore!);
    await expect(page.getByTestId("pipeline-open-total")).toHaveText(openTotalBefore!);
  });
});
