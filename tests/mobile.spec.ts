import { expect, test } from "@playwright/test";
import { assertNoOverflow, enterPuzzle, pieceIds } from "./helpers";

test("native touch drag and tap, automatic photo transition and typed letter", async ({ page, context }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await enterPuzzle(page, true);
  await assertNoOverflow(page);
  await page.screenshot({ path: "test-results/mobile-puzzle.png", fullPage: true, animations: "disabled" });
  // Even the last tray row and the board are reachable without scrolling.
  const boardBounds = await page.getByTestId("puzzle-board").boundingBox();
  const trayBounds = await page.locator(".piece-tray").boundingBox();
  expect(boardBounds?.y).toBeGreaterThanOrEqual(0);
  expect((trayBounds?.y ?? 0) + (trayBounds?.height ?? 0)).toBeLessThanOrEqual(page.viewportSize()!.height);

  const source = await page.locator('[data-piece-id="r1-c1"]').boundingBox();
  const target = await page.locator('[data-target-id="r1-c1"]').boundingBox();
  if (!source || !target) throw new Error("Missing touch geometry");
  const cdp = await context.newCDPSession(page);
  const startX = source.x + source.width / 2;
  const startY = source.y + source.height / 2;
  const endX = target.x + target.width / 2;
  const endY = target.y + target.height / 2;
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: startX, y: startY }] });
  for (let i = 1; i <= 15; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: startX + ((endX - startX) * i) / 15, y: startY + ((endY - startY) * i) / 15 }] });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");

  for (const id of pieceIds.slice(1)) {
    await page.locator(`[data-piece-id="${id}"]`).tap();
    await page.locator(`[data-target-id="${id}"]`).tap();
  }
  await expect(page.locator(".experience")).toHaveAttribute("data-scene", "photo");
  await page.screenshot({ path: "test-results/mobile-photo.png", fullPage: true, animations: "disabled" });
  await expect(page.locator(".experience")).toHaveAttribute("data-scene", "letter");
  await expect(page.getByRole("button", { name: "แสดงข้อความทั้งหมด" })).toBeVisible();
  await expect(page.locator(".typing-cursor")).toHaveCount(0, { timeout: 15_000 });
  await assertNoOverflow(page);
  await page.screenshot({ path: "test-results/mobile-letter.png", fullPage: true, animations: "disabled" });
  await page.getByRole("button", { name: "หยุดแอนิเมชัน" }).tap();
  await expect(page.locator(".experience")).toHaveAttribute("data-motion", "false");
  expect(errors).toEqual([]);
});
