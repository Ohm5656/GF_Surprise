import { test, expect } from "@playwright/test";
import { enterPuzzle, solve, assertNoOverflow } from "./helpers";

test("native touch follows the finger, highlights the target and locks a correct piece", async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await enterPuzzle(page);
  const a = await page.locator('[data-piece-id="r1-c1"]').boundingBox();
  const b = await page.locator('[data-slot="0"]').boundingBox();
  if (!a || !b) throw new Error("Missing geometry");
  const session = await context.newCDPSession(page);
  const x = a.x + a.width / 2, y = a.y + a.height / 2;
  await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  for (let i = 1; i <= 15; i++) await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + (b.x + b.width / 2 - x) * i / 15, y: y + (b.y + b.height / 2 - y) * i / 15 }] });
  await expect(page.locator(".drag-preview")).toBeVisible();
  await expect(page.locator('[data-slot="0"]')).toHaveClass(/is-near/);
  await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect(page.locator('[data-slot="0"]')).toHaveAttribute("data-placed", "true");
  await expect(page.locator('[data-piece-id="r1-c1"]')).toBeDisabled();
  await solve(page, "tap");
  await assertNoOverflow(page);
});
