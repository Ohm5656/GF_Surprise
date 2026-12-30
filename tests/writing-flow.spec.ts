import { test, expect } from "@playwright/test";
import config from "../src/config/motion/letter-memory-finale.json";
import { assertNoOverflow } from "./helpers";

test("greeting writes in order and the final message starts only after the heart is complete", async ({ page }, testInfo) => {
  await page.goto("/");
  await page.mouse.click(5, 5);
  const greeting = page.locator("#intro-heading .handwritten-text");
  await expect.poll(async () => {
    const count = Number(await greeting.getAttribute("data-written-count"));
    return count > 0 && count < 11;
  }).toBe(true);
  expect(Number(await greeting.getAttribute("data-write-progress"))).toBeLessThan(1);
  const initialWidth = (await greeting.boundingBox())!.width;
  await page.screenshot({ path: `test-results/${testInfo.project.name}-greeting-writing.png` });
  await expect(greeting).toHaveAttribute("data-write-progress", "1.000");
  expect((await greeting.boundingBox())!.width).toBeCloseTo(initialWidth, 1);
  await assertNoOverflow(page);

  const { buildSync } = await import("esbuild");
  const bundle = buildSync({
    stdin: { contents: `
      import React from 'react';
      import {createRoot} from 'react-dom/client';
      import {RomanceFinale} from './src/components/romance-finale';
      const host=document.createElement('div'); document.body.replaceChildren(host);
      const root=createRoot(host);
      window.renderWriting=(elapsed,reducedMotion=false)=>root.render(
        <RomanceFinale frame={{scene:'finale-heart',elapsed,total:elapsed,delta:0,paused:false}} reducedMotion={reducedMotion} onReplay={()=>{}}/>
      );
    `, resolveDir: process.cwd(), loader: "tsx" },
    bundle: true, write: false, platform: "browser", format: "iife",
    define: { "process.env.NODE_ENV": '"production"' },
  });
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const render = async (elapsed: number, reduced = false) => {
    await page.evaluate(({ elapsed, reduced }) => (window as unknown as { renderWriting: (elapsed: number, reduced: boolean) => void }).renderWriting(elapsed, reduced), { elapsed, reduced });
  };
  const writing = page.locator(".heart-message .handwritten-text");
  const textStarts = config.ending.heartDrawMs + config.ending.textStartAfterHeartMs;
  for (const time of [0, config.ending.heartDrawMs - 1, config.ending.heartDrawMs, textStarts]) {
    await render(time);
    await expect(writing).toHaveAttribute("data-write-progress", "0.000");
    await expect(page.locator('.heart-message .handwritten-letter:visible')).toHaveCount(0);
  }
  await expect(page.locator(".finale-heart-art")).toHaveAttribute("data-draw-progress", "1.000");
  await render(textStarts + config.ending.textRevealMs / 2);
  await expect(writing).toHaveAttribute("data-write-progress", "0.500");
  const ink = await writing.locator(".handwritten-letter").evaluateAll(nodes => nodes.map(node => Number(node.getAttribute("data-ink"))));
  expect(ink[0]).toBe(1);
  expect(ink.at(-1)).toBe(0);
  expect(ink.filter(value => value > 0 && value < 1).length).toBeLessThanOrEqual(1);
  expect(ink.every((value, index) => index === 0 || value <= ink[index - 1])).toBe(true);
  await page.screenshot({ path: `test-results/${testInfo.project.name}-heart-writing.png` });
  await render(textStarts + config.ending.textRevealMs);
  await expect(writing).toHaveAttribute("data-write-progress", "1.000");
  await expect(page.getByRole("heading", { name: config.ending.text, exact: true })).toBeVisible();
  await assertNoOverflow(page);
  await render(0, true);
  await expect(writing).toHaveAttribute("data-write-progress", "1.000");
  await expect(page.locator('.finale-heart-art path').last()).toHaveAttribute('stroke-dashoffset', '0');
});
