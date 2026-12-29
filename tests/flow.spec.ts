import { test, expect } from "@playwright/test";
import { enterPuzzle, solve, assertNoOverflow, dragPiece } from "./helpers";

test("opening, outside pieces, assembled photo, all 16 memories, letter and replay", async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("response", response => { if (response.status() >= 400 && new URL(response.url()).origin === "http://127.0.0.1:3100") errors.push(`${response.status()} ${response.url()}`); });
  const name = testInfo.project.name;
  await enterPuzzle(page, name);
  await assertNoOverflow(page);
  await expect(page.locator(".puzzle-images image")).toHaveCount(0);
  await expect(page.locator(".piece-tray [data-piece-id]")).toHaveCount(9);
  if (name !== "mobile") {
    const geometry = await page.evaluate(() => {
      const board = document.querySelector(".puzzle-board")!.getBoundingClientRect();
      return [...document.querySelectorAll(".tray-piece")].map(piece => {
        const p = piece.getBoundingClientRect();
        return { outside: p.right <= board.left || p.left >= board.right || p.bottom <= board.top || p.top >= board.bottom, visible: p.left >= 0 && p.right <= innerWidth && p.top >= 0 && p.bottom <= innerHeight };
      });
    });
    expect(geometry.every(piece => piece.outside && piece.visible)).toBe(true);
  }
  await page.screenshot({ path: `test-results/${name}-puzzle.png`, animations: "disabled" });
  if (name !== "mobile") {
    await dragPiece(page, 0, 1);
    await expect(page.locator('[data-slot="1"]')).toHaveAttribute("data-placed", "false");
    await dragPiece(page, 0, 0);
    await expect(page.locator('[data-slot="0"]')).toHaveAttribute("data-placed", "true");
  }
  await page.getByRole("button", { name: "เริ่มใหม่", exact: true }).click();
  await expect(page.locator('[data-slot="0"]')).toHaveAttribute("data-placed", "false");
  await page.getByRole("button", { name: "ดูภาพใบ้" }).click();
  await expect(page.getByAltText("ภาพต้นฉบับสำหรับช่วยต่อ")).toBeVisible();
  await expect(page.getByAltText("ภาพต้นฉบับสำหรับช่วยต่อ")).not.toBeVisible();
  await solve(page, name === "mobile" ? "tap" : "mouse");
  await expect(page.getByAltText("ภาพคู่ที่ประกอบครบแล้ว")).toBeVisible();
  await page.screenshot({ path: `test-results/${name}-assembled.png`, animations: "disabled" });
  await expect(page.locator(".experience")).toHaveAttribute("data-scene", "puzzle");
  await page.getByRole("button", { name: "ดูความทรงจำของเรา" }).click();
  await expect(page.locator(".collage-card")).toHaveCount(16);
  await expect.poll(() => page.locator(".collage-card img").evaluateAll(images => images.every(img => (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0))).toBe(true);
  const months = await page.locator(".collage-card").evaluateAll(cards => cards.map(card => Number(card.getAttribute("data-month"))));
  expect(months).toEqual([1, 2, 2, 3, 3, 4, 4, 5, 6, 7, 8, 9, 10, 11, 12, 12]);
  expect(await page.locator(".collage-card img").evaluateAll(images => new Set(images.map(img => (img as HTMLImageElement).src)).size)).toBe(16);
  await expect(page.locator('.collage-card[data-settled="true"]')).toHaveCount(16);
  if (name !== "mobile") {
    expect(await page.locator(".collage-card").evaluateAll(cards => cards.every(card => {
      const r = card.getBoundingClientRect();
      return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && getComputedStyle(card).opacity === "1";
    }))).toBe(true);
  }
  await page.screenshot({ path: `test-results/${name}-collage.png`, fullPage: true });
  await assertNoOverflow(page);
  await page.getByRole("button", { name: "เปิดภาพความทรงจำ 16", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByAltText("ภาพความทรงจำ 16 ขนาดใหญ่")).toBeVisible();
  await page.getByRole("button", { name: "ภาพถัดไป", exact: true }).click();
  await expect(page.getByAltText("ภาพความทรงจำ 1 ขนาดใหญ่")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page.waitForTimeout(1500);
  await expect(page.locator(".experience")).toHaveAttribute("data-scene", "collage");
  await page.getByRole("button", { name: "เปิดจดหมาย", exact: true }).click();
  await expect(page.getByRole("heading", { name: /จดหมายปีใหม่/ })).toBeVisible();
  await expect(page.getByTestId("letter-body")).toHaveText("");
  await assertNoOverflow(page);
  await page.getByRole("button", { name: "ดูเซอร์ไพรส์อีกครั้ง" }).click();
  await expect(page.locator(".experience")).toHaveAttribute("data-scene", "intro");
  await expect(page.locator(".fireworks canvas")).toHaveAttribute("data-phase", "waiting");
  expect(errors).toEqual([]);
});
