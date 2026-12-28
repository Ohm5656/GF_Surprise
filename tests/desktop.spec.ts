import { test, expect } from "@playwright/test";
import { enterPuzzle, swapMouse, solve, assertNoOverflow } from "./helpers";

test("reference flow, mouse swaps, restart, hint, persistent photo, blank letter and replay", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await enterPuzzle(page, true);
  await assertNoOverflow(page);
  await expect(page.locator("[data-slot]")).toHaveCount(9);
  await expect(page.locator(".site-header, .site-footer, .piece-tray")).toHaveCount(0);
  await page.screenshot({ path: "test-results/reference-14-puzzle.png", animations: "disabled" });
  const firstId = await page.locator('[data-slot="0"]').getAttribute("data-piece-id");
  await swapMouse(page, 0, 1);
  await expect(page.locator('[data-slot="1"]')).toHaveAttribute("data-piece-id", firstId!);
  await page.getByRole("button", { name: "เริ่มใหม่", exact: true }).click();
  await expect(page.locator('[data-slot="0"]')).toHaveAttribute("data-piece-id", firstId!);
  await page.getByRole("button", { name: "ดูภาพใบ้" }).click();
  await expect(page.getByAltText("ภาพต้นฉบับสำหรับช่วยต่อ")).toBeVisible();
  await expect(page.getByAltText("ภาพต้นฉบับสำหรับช่วยต่อ")).not.toBeVisible();
  await solve(page, "mouse");
  await expect(page.locator(".experience")).toHaveAttribute("data-scene", "photo");
  const photo = await page.getByTestId("memory-photo").elementHandle();
  const before = await page.getByTestId("memory-photo").boundingBox();
  await page.screenshot({ path: "test-results/reference-20-photo.png", animations: "disabled" });
  await expect(page.locator(".experience")).toHaveAttribute("data-scene", "letter");
  await expect(page.getByRole("heading", { name: /จดหมายปีใหม่/ })).toBeVisible();
  expect(await photo!.evaluate(el => el === document.querySelector('[data-testid="memory-photo"]'))).toBe(true);
  await expect.poll(async () => (await page.getByTestId("memory-photo").boundingBox())!.width).toBeLessThan(before!.width * .65);
  await expect(page.getByTestId("letter-body")).toHaveText("");
  await expect(page.locator(".typing-cursor")).toHaveCount(0);
  await page.screenshot({ path: "test-results/reference-26-letter.png", animations: "disabled" });
  await assertNoOverflow(page);
  await page.getByRole("button", { name: "ดูเซอร์ไพรส์อีกครั้ง" }).click();
  await expect(page.locator(".experience")).toHaveAttribute("data-scene", "intro");
  expect(errors).toEqual([]);
});

test("keyboard swap, Escape, reduced motion and 320px layout", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 640 });
  await enterPuzzle(page);
  await page.locator('[data-slot="0"]').focus();
  await page.keyboard.press("Space");
  await expect(page.locator('[data-slot="0"]')).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(page.locator('[data-slot="0"]')).toHaveAttribute("aria-pressed", "false");
  await solve(page, "keyboard");
  await expect(page.locator(".experience")).toHaveAttribute("data-scene", "photo");
  await page.getByRole("button", { name: "เปิดจดหมาย", exact: true }).click();
  await expect(page.locator(".experience")).toHaveAttribute("data-scene", "letter");
  await expect(page.locator(".experience")).toHaveAttribute("data-motion", "false");
  await assertNoOverflow(page);
});

test("configured Thai text types by grapheme, supports reveal-all and reduced motion", async ({ page }) => {
  const { buildSync } = await import("esbuild");
  const result = buildSync({
    stdin: {
      contents: `import React from "react"; import {createRoot} from "react-dom/client"; import {TypedLetter} from "./src/components/surprise-experience";
        window.renderLetter = (text, reducedMotion = false) => { const host = document.createElement("div"); document.body.replaceChildren(host); createRoot(host).render(<TypedLetter text={text} reducedMotion={reducedMotion}/>); };`,
      resolveDir: process.cwd(), loader: "tsx",
    },
    bundle: true, write: false, platform: "browser", format: "iife",
    define: { "process.env.NODE_ENV": '"production"' },
  });
  await page.goto("/");
  await page.addScriptTag({ content: result.outputFiles[0].text });
  const sample = "สวัสดีปีใหม่\n\nทดสอบข้อความภาษาไทย";
  await page.evaluate((text) => (window as unknown as { renderLetter: (text: string, reduced?: boolean) => void }).renderLetter(text), sample);
  const typed = page.getByTestId("letter-body").locator('[aria-hidden="true"]');
  await expect(page.locator(".typing-cursor")).toBeVisible();
  await expect(typed).toContainText("สวัสดี");
  await expect(page.getByTestId("letter-body")).toHaveAttribute("data-finished", "false");
  await page.getByRole("button", { name: "แสดงข้อความทั้งหมด" }).click();
  await expect(typed).toHaveText(sample);
  await page.evaluate((text) => (window as unknown as { renderLetter: (text: string, reduced?: boolean) => void }).renderLetter(text, true), sample);
  await expect(typed).toHaveText(sample);
  await expect(page.locator(".typing-cursor")).toHaveCount(0);
});
