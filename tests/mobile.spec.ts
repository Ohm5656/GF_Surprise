import { test, expect } from "@playwright/test";
import { enterPuzzle, solve, assertNoOverflow } from "./helpers";

test("native touch drag, tap to swap, full mobile flow and motion pause", async ({ page, context }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await enterPuzzle(page);
  await page.screenshot({ path: "test-results/mobile-puzzle.png", animations: "disabled" });
  const a = await page.locator('[data-slot="0"]').boundingBox();
  const b = await page.locator('[data-slot="8"]').boundingBox();
  if (!a || !b) throw new Error("Missing geometry");
  const firstId = await page.locator('[data-slot="0"]').getAttribute("data-piece-id");
  const session = await context.newCDPSession(page);
  const x = a.x + a.width / 2, y = a.y + a.height / 2;
  await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  for (let i = 1; i <= 15; i++) await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + (b.x + b.width / 2 - x) * i / 15, y: y + (b.y + b.height / 2 - y) * i / 15 }] });
  await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect(page.locator('[data-slot="8"]')).toHaveAttribute("data-piece-id", firstId!);
  await solve(page, "tap");
  await expect(page.locator(".experience")).toHaveAttribute("data-scene", "photo");
  await page.screenshot({ path: "test-results/mobile-photo.png", animations: "disabled" });
  await expect(page.locator(".experience")).toHaveAttribute("data-scene", "letter");
  await page.screenshot({ path: "test-results/mobile-letter.png", animations: "disabled" });
  await assertNoOverflow(page);
  await page.getByRole("button", { name: "หยุดแอนิเมชัน" }).tap();
  await expect(page.locator(".experience")).toHaveAttribute("data-motion", "false");
  expect(errors).toEqual([]);
});
