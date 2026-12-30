import { expect, type Page } from "@playwright/test";

export const pieceIds = Array.from({ length: 9 }, (_, i) => `r${Math.floor(i / 3) + 1}-c${i % 3 + 1}`);

export async function enterPuzzle(page: Page, capture?: string) {
  await page.goto("/");
  await page.getByRole("button", { name: "เปิดเซอร์ไพรส์", exact: true }).click();
  const canvas = page.locator(".fireworks canvas");
  if (capture) {
    for (const [name, elapsed] of [["spark", 1000], ["rockets", 2600], ["fireworks", 5700]] as const) {
      await expect.poll(async () => Number(await canvas.getAttribute("data-elapsed"))).toBeGreaterThan(elapsed);
      await page.screenshot({ path: `test-results/${capture}-${name}.png` });
    }
  }
  await expect(page.getByRole("heading", { name: "Happy New Year", exact: true })).toBeVisible({ timeout: 16000 });
  await expect(page.locator(".new-year-number .sr-only")).toHaveText("2027");
  await expect(page.locator(".celebration-scene .anniversary-title .sr-only")).toHaveText("สุขสันต์วันครบรอบ 2 ปี 2 เดือนนะอ้วนน");
  await page.getByRole("button", { name: "เปิดภาพที่ซ่อนอยู่" }).click();
  await expect(page.getByTestId("puzzle-board")).toBeVisible();
}

export async function assertNoOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

export async function dragPiece(page: Page, piece: number, target: number) {
  const source = page.locator(`[data-piece-id="${pieceIds[piece]}"]`);
  await source.scrollIntoViewIfNeeded();
  const a = await source.boundingBox(), b = await page.locator(`[data-slot="${target}"]`).boundingBox();
  if (!a || !b) throw new Error("Missing puzzle geometry");
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
  await page.mouse.up();
}

export async function solve(page: Page, method: "tap" | "keyboard" | "mouse") {
  for (let target = 0; target < 9; target++) {
    if (await page.locator(`[data-slot="${target}"]`).getAttribute("data-placed") === "true") continue;
    if (method === "mouse") await dragPiece(page, target, target);
    else {
      for (const button of [page.locator(`[data-piece-id="${pieceIds[target]}"]`), page.locator(`[data-slot="${target}"]`)]) {
        if (method === "tap") await button.tap();
        else { await button.focus(); await page.keyboard.press("Enter"); }
      }
    }
    await expect(page.locator(`[data-slot="${target}"]`)).toHaveAttribute("data-placed", "true");
  }
  await expect(page.getByTestId("puzzle-board")).toHaveAttribute("data-complete", "true");
}
