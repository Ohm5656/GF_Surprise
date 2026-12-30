import { test, expect } from "@playwright/test";
import config from "../src/config/motion/letter-memory-finale.json";
import { assertNoOverflow } from "./helpers";

test("monthly Polaroids keep their photo and Thai caption while travelling into twelve distinct slots", async ({ page }, testInfo) => {
  const { buildSync } = await import("esbuild");
  const bundle = buildSync({
    stdin: { contents: `
      import React from 'react';
      import {createRoot} from 'react-dom/client';
      import {RomanceFinale} from './src/components/romance-finale';
      const host=document.createElement('div'); document.body.replaceChildren(host);
      const root=createRoot(host);
      window.renderMonth=(elapsed,reducedMotion=false,scene='monthly-memory')=>root.render(
        <RomanceFinale frame={{scene,elapsed,total:elapsed,delta:0,paused:false}} reducedMotion={reducedMotion} onReplay={()=>{}}/>
      );
    `, resolveDir: process.cwd(), loader: "tsx" },
    bundle: true, write: false, platform: "browser", format: "iife",
    define: { "process.env.NODE_ENV": '"production"' },
  });
  await page.goto("/");
  const backdrop = await page.locator('.night-sky').evaluate(node => node.outerHTML);
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  await page.locator('body').evaluate((node, html) => node.insertAdjacentHTML('afterbegin', html), backdrop);
  const render = async (elapsed: number, reduced = false) => {
    await page.evaluate(({ elapsed, reduced }) => (window as unknown as { renderMonth: (elapsed: number, reduced: boolean) => void }).renderMonth(elapsed, reduced), { elapsed, reduced });
  };
  let start = config.entry.transitionToMonthOneMs;
  for (const [index, month] of config.monthlyMontage.months.entries()) {
    await render(start + 100);
    const frame = page.locator('.monthly-group[data-current="true"]');
    const original = await frame.locator("figure").elementHandle();
    await expect(frame.locator('.monthly-photo-slot')).toHaveAttribute('data-insert-progress', '0.000');
    const hiddenY = await frame.locator('img').evaluate(node => new DOMMatrix(getComputedStyle(node).transform).m42);
    expect(hiddenY).toBeLessThan(0);
    await render(start + config.monthlyMontage.insertion.slideDelayMs + config.monthlyMontage.insertion.slideMs * .4);
    await expect(frame).toHaveAttribute('data-state', 'inserting');
    await expect(frame.locator('.monthly-photo-slot')).toHaveAttribute('data-insert-progress', '0.400');
    const insertingY = await frame.locator('img').evaluate(node => new DOMMatrix(getComputedStyle(node).transform).m42);
    expect(insertingY).toBeGreaterThan(hiddenY); expect(insertingY).toBeLessThan(0);
    expect(await original!.evaluate(node => node.isConnected)).toBe(true);
    if (index === 1) await page.screenshot({ path: `test-results/${testInfo.project.name}-memory-inserting.png` });
    await render(start + month.entranceMs);
    const current = page.locator('.monthly-group[data-current="true"]');
    await expect(current).toHaveAttribute("data-month", String(month.month));
    await expect(current.locator("img")).toHaveCount(1);
    await expect(current.locator("figcaption")).toContainText(month.label);
    await expect(page.locator('.monthly-group[data-state="pinned"]')).toHaveCount(index);
    await expect(current.locator('.monthly-photo-slot')).toHaveAttribute('data-insert-progress', '1.000');
    await expect(current.locator('img')).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');
    const featured = await current.boundingBox();
    await render(start + month.entranceMs + month.dwellMs + month.transitionMs / 2);
    await expect(current).toHaveAttribute("data-state", "pinning");
    expect((await current.boundingBox())!.width).toBeLessThan(featured!.width);
    expect(await original!.evaluate(node => node.isConnected)).toBe(true);
    if (index === 5) await page.screenshot({ path: `test-results/${testInfo.project.name}-taping.png` });
    await render(start + month.entranceMs + month.dwellMs + month.transitionMs);
    await expect(page.locator('.monthly-group[data-state="pinned"]')).toHaveCount(index + 1);
    start += month.entranceMs + month.dwellMs + month.transitionMs;
  }
  await expect.poll(() => page.locator(".monthly-card img").evaluateAll(images => images.every(image => (image as HTMLImageElement).naturalWidth > 0))).toBe(true);
  await page.evaluate(() => document.fonts.ready);
  await assertNoOverflow(page);
  const cards = await page.locator(".monthly-card").evaluateAll(nodes => nodes.map(node => {
    const box = node.getBoundingClientRect();
    return { left: box.left, right: box.right, top: box.top, bottom: box.bottom };
  }));
  const size = page.viewportSize()!;
  expect(cards.every(card => card.left >= 0 && card.right <= size.width && card.top >= 0 && card.bottom <= size.height)).toBe(true);
  for (let i = 0; i < cards.length; i++) for (let j = i + 1; j < cards.length; j++) {
    const a = cards[i], b = cards[j];
    expect(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top).toBe(true);
  }
  await page.screenshot({ path: `test-results/${testInfo.project.name}-scrapbook.png` });
  await render(config.entry.transitionToMonthOneMs + 700, true);
  await expect(page.locator('.monthly-group[data-current="true"]')).toHaveAttribute("data-state", "showing");
  await expect(page.locator(".monthly-card")).toHaveCSS("transform", "none");
  await assertNoOverflow(page);
});
