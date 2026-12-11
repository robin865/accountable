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
});
