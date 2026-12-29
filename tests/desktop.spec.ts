import { test, expect } from "@playwright/test";
import { enterPuzzle, solve, assertNoOverflow } from "./helpers";

test("completion pause/reset cancels progression, failed photos have retry and a working exit", async ({ page }) => {
  let failPhoto = true;
  await page.route("**/memory/month-03-a.webp*", route => failPhoto ? route.fulfill({status:404, body:"missing"}) : route.continue());
  await enterPuzzle(page);
  await solve(page, "keyboard");
  await page.getByRole("button", {name:"หยุดแอนิเมชัน"}).click();
  const elapsed = await page.locator('.experience').getAttribute('data-elapsed');
  await page.waitForTimeout(900);
  await expect(page.locator('.experience')).toHaveAttribute('data-elapsed',elapsed!);
  await expect(page.locator('.experience')).toHaveAttribute('data-scene','puzzle-complete');
  await page.getByRole('button',{name:'เริ่มใหม่',exact:true}).click();
  await page.getByRole('button',{name:'เล่นแอนิเมชัน'}).click();
  await page.waitForTimeout(3000);
  await expect(page.locator('.experience')).toHaveAttribute('data-scene','puzzle');
  await expect(page.locator('[data-placed="true"]')).toHaveCount(0);
  await solve(page,'keyboard');
  await expect(page.getByRole('button',{name:'กดเพื่อไปต่อ'})).toBeVisible({timeout:20000});
  await expect(page.getByText('มีภาพโหลดไม่สำเร็จ 1 ใบ สามารถไปต่อได้')).toBeVisible();
  failPhoto = false;
  await page.getByRole('button',{name:'ลองโหลดรูปอีกครั้ง'}).click();
  await expect(page.locator('.asset-error')).toHaveCount(0);
  await page.getByRole('button',{name:'กดเพื่อไปต่อ'}).click();
  await expect(page.getByRole('heading',{name:/จดหมายปีใหม่/})).toBeVisible();
});

test("pause and hidden tab freeze the opening clock; resume continues the same cue", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "เปิดเซอร์ไพรส์", exact: true }).focus();
  await page.keyboard.press("Space");
  const canvas = page.locator(".fireworks canvas");
  await expect.poll(async () => Number(await canvas.getAttribute("data-elapsed"))).toBeGreaterThan(600);
  await page.getByRole("button", { name: "หยุดแอนิเมชัน" }).click();
  const before = await canvas.getAttribute("data-elapsed");
  await page.waitForTimeout(700);
  expect(await canvas.getAttribute("data-elapsed")).toBe(before);
  await page.getByRole("button", { name: "เล่นแอนิเมชัน" }).click();
  await expect.poll(async () => Number(await canvas.getAttribute("data-elapsed"))).toBeGreaterThan(Number(before) + 200);
  await page.evaluate(() => Object.defineProperty(document, "hidden", { configurable: true, value: true }));
  const hiddenAt = await canvas.getAttribute("data-elapsed");
  await page.waitForTimeout(700);
  expect(await canvas.getAttribute("data-elapsed")).toBe(hiddenAt);
  await page.evaluate(() => Object.defineProperty(document, "hidden", { configurable: true, value: false }));
  await expect.poll(async () => Number(await canvas.getAttribute("data-elapsed"))).toBeGreaterThan(Number(hiddenAt) + 200);
});

test("keyboard placement, Escape and reduced motion work at 320px", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 640 });
  await enterPuzzle(page);
  const first = page.locator('[data-piece-id="r1-c1"]');
  await first.focus(); await page.keyboard.press("Enter");
  await expect(first).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(first).toHaveAttribute("aria-pressed", "false");
  await solve(page, "keyboard");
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
