import { expect, test } from "@playwright/test";
import { assertNoOverflow, dragPiece, enterPuzzle, pieceIds } from "./helpers";

test("all scenes, actual mouse drag, validation, reset, hint, letter and replay", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await page.screenshot({ path: "test-results/desktop-intro.png", fullPage: true, animations: "disabled" });
  await enterPuzzle(page, true);
  await assertNoOverflow(page);
  await page.screenshot({ path: "test-results/desktop-puzzle.png", fullPage: true, animations: "disabled" });

  await page.locator('[data-piece-id="r1-c1"]').click();
  await page.locator('[data-target-id="r3-c4"]').click();
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  await expect(page.getByRole("status").filter({ hasText: "ชิ้นนี้ยังไม่ตรง" })).toBeVisible();
  await dragPiece(page, "r2-c2");
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
  await page.getByRole("button", { name: "↺ เริ่มใหม่" }).click();
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  await page.getByRole("button", { name: "ดูภาพต้นฉบับชั่วคราว" }).click();
  await expect(page.getByAltText("ภาพต้นฉบับสำหรับช่วยต่อ")).toBeVisible();
  await expect(page.getByAltText("ภาพต้นฉบับสำหรับช่วยต่อ")).not.toBeVisible();

  // A release outside the board must not place or lose the piece.
  const first = await page.locator('[data-piece-id="r1-c1"]').boundingBox();
  if (!first) throw new Error("Missing source");
  await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2);
  await page.mouse.down();
  await page.mouse.move(10, 10, { steps: 12 });
  await page.mouse.up();
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  await expect(page.locator(".drag-ghost")).toHaveCount(0);

  for (const id of pieceIds) await dragPiece(page, id);
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "12");
  await expect(page.getByAltText("ภาพจิ๊กซอที่ประกอบครบแล้ว")).toBeVisible();
  await expect(page.locator(".experience")).toHaveAttribute("data-scene", "photo");
  await page.screenshot({ path: "test-results/desktop-photo.png", fullPage: true, animations: "disabled" });
  await page.getByRole("button", { name: "เปิดจดหมาย", exact: true }).click();
  await expect(page.getByRole("heading", { name: "จดหมายปีใหม่" })).toBeVisible();
  await expect(page.getByTestId("letter-body").locator('[aria-hidden="true"]')).toContainText("[ใส่");
  await page.getByRole("button", { name: "แสดงข้อความทั้งหมด" }).click();
  await expect(page.getByTestId("letter-body").locator('[aria-hidden="true"]')).toContainText("[เพิ่มคำอวยพรหรือเรื่องราวที่อยากบอก]");
  await page.screenshot({ path: "test-results/desktop-letter.png", fullPage: true, animations: "disabled" });
  await page.getByRole("button", { name: "↺ ดูเซอร์ไพรส์อีกครั้ง" }).click();
  await expect(page.locator(".experience")).toHaveAttribute("data-scene", "intro");
  expect(errors).toEqual([]);
});

test("keyboard selection, responsive small screen, and reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 640 });
  await enterPuzzle(page);
  await expect(page.locator(".experience")).toHaveAttribute("data-motion", "false");
  await expect(page.getByRole("button", { name: "เล่นแอนิเมชัน" })).toBeDisabled();
  await assertNoOverflow(page);
  for (const id of pieceIds) {
    await page.locator(`[data-piece-id="${id}"]`).focus();
    await page.keyboard.press("Enter");
    await page.locator(`[data-target-id="${id}"]`).focus();
    await page.keyboard.press("Space");
  }
  await expect(page.locator(".experience")).toHaveAttribute("data-scene", "photo");
  await page.getByRole("button", { name: "เปิดจดหมาย", exact: true }).click();
  await expect(page.getByTestId("letter-body").locator('[aria-hidden="true"]')).toContainText("[เพิ่มคำอวยพรหรือเรื่องราวที่อยากบอก]");
  await expect(page.locator(".typing-cursor")).toHaveCount(0);
  await assertNoOverflow(page);
});
