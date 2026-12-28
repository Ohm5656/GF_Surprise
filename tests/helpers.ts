import { expect, type Page } from "@playwright/test";

export const pieceIds = Array.from({ length: 12 }, (_, i) => `r${Math.floor(i / 4) + 1}-c${(i % 4) + 1}`);

export async function enterPuzzle(page: Page, captureCelebration = false) {
  await page.goto("/");
  await page.getByRole("button", { name: "เปิดเซอร์ไพรส์", exact: true }).click();
  await expect(page.locator(".countdown-number")).toHaveText("3");
  await expect(page.locator(".countdown-number")).toHaveText("2");
  await expect(page.locator(".countdown-number")).toHaveText("1");
  await expect(page.getByRole("heading", { name: "Happy New Year", exact: true })).toBeVisible();
  await expect(page.locator(".new-year-number")).toHaveText("2027");
  if (captureCelebration) {
    await page.screenshot({ path: `test-results/${page.viewportSize()!.width > 700 ? "desktop" : "mobile"}-celebration.png`, fullPage: true, animations: "disabled" });
  }
  await page.getByRole("button", { name: "เปิดภาพที่ซ่อนอยู่" }).click();
  await expect(page.getByTestId("puzzle-board")).toBeVisible();
  await expect.poll(() => page.locator(".piece-button img").evaluateAll((images) => images.every((image) => (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0))).toBe(true);
}

export async function assertNoOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

export async function dragPiece(page: Page, id: string) {
  const source = await page.locator(`[data-piece-id="${id}"]`).boundingBox();
  const target = await page.locator(`[data-target-id="${id}"]`).boundingBox();
  if (!source || !target) throw new Error(`Missing geometry for ${id}`);
  await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 15 });
  await page.mouse.up();
}
