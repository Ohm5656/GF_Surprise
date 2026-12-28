import { expect, type Page } from "@playwright/test";

export const pieceIds = Array.from({ length: 9 }, (_, i) => `r${Math.floor(i / 3) + 1}-c${i % 3 + 1}`);

export async function enterPuzzle(page: Page, capture = false) {
  await page.goto("/");
  await page.getByRole("button", { name: "เปิดเซอร์ไพรส์", exact: true }).click();
  await expect(page.locator(".countdown-number")).toHaveText("3");
  if (capture) await page.screenshot({ path: "test-results/reference-02-countdown.png" });
  await expect(page.locator(".countdown-number")).toHaveText("2");
  await expect(page.locator(".countdown-number")).toHaveText("1");
  await expect(page.getByRole("heading", { name: "Happy New Year", exact: true })).toBeVisible();
  await expect(page.locator(".new-year-number")).toHaveText("2027");
  await expect(page.locator(".anniversary-title")).toHaveText("Happy ครบรอบ 2.2 Year");
  await expect(page.getByRole("button", { name: "เปิดภาพที่ซ่อนอยู่" })).toBeEnabled();
  if (capture) {
    await page.screenshot({ path: "test-results/reference-08-celebration.png", animations: "disabled" });
    await page.locator(".new-year-title").evaluate((element) => { element.style.fontFamily = "Sacramento"; });
    await page.screenshot({ path: "test-results/font-sacramento.png", animations: "disabled" });
    await page.locator(".new-year-title").evaluate((element) => { element.style.fontFamily = "Allura"; });
  }
  await page.getByRole("button", { name: "เปิดภาพที่ซ่อนอยู่" }).click();
  await expect(page.getByTestId("puzzle-board")).toBeVisible();
}

export async function assertNoOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

export async function swapMouse(page: Page, from: number, to: number) {
  const a = await page.locator(`[data-slot="${from}"]`).boundingBox();
  const b = await page.locator(`[data-slot="${to}"]`).boundingBox();
  if (!a || !b) throw new Error("Missing geometry");
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
  await page.mouse.up();
}

export async function solve(page: Page, method: "tap" | "keyboard" | "mouse") {
  for (let target = 0; target < 9; target++) {
    const current = await page.locator(`[data-piece-id="${pieceIds[target]}"]`).getAttribute("data-slot");
    const from = Number(current);
    if (from === target) continue;
    if (method === "mouse") await swapMouse(page, from, target);
    else for (const slot of [from, target]) {
      const button = page.locator(`[data-slot="${slot}"]`);
      if (method === "tap") await button.tap();
      else { await button.focus(); await page.keyboard.press("Enter"); }
    }
    await expect(page.locator(`[data-slot="${target}"]`)).toHaveAttribute("data-piece-id", pieceIds[target]);
  }
  await expect(page.getByTestId("puzzle-board")).toHaveAttribute("data-complete", "true");
}
