import { test, expect } from "@playwright/test";
import { observeAudio, soundEvents } from "./audio-observer";
import { solve } from "./helpers";
import fireworks from "../src/config/motion/fireworks-presets.json";

test("provided effects decode, follow rocket/burst cues, mute, pause, and distinguish wrong slots from a completed puzzle", async ({ page }) => {
  await observeAudio(page);
  await page.goto("/");
  await expect.poll(() => page.evaluate(() => (window as unknown as { decodedSounds: number }).decodedSounds)).toBe(10);
  expect(await soundEvents(page)).toHaveLength(0);
  await page.getByRole("button", { name: "แตะเปิดเสียง", exact: true }).click();
  await expect(page.getByRole("button", { name: "ปิดเสียง", exact: true })).toBeVisible();
  await expect.poll(async () => (await soundEvents(page)).filter(event => event.kind === "typing").length).toBeGreaterThan(0);
  await page.getByRole("button", { name: "ปิดเสียง", exact: true }).click();
  const mutedAt = (await soundEvents(page)).length;
  await page.waitForTimeout(350);
  expect(await soundEvents(page)).toHaveLength(mutedAt);
  await page.getByRole("button", { name: "เปิดเสียง", exact: true }).click();
  await expect(page.locator("#intro-heading .handwritten-text")).toHaveAttribute("data-write-progress", "1.000");
  const finishedAt = (await soundEvents(page)).length;
  await page.waitForTimeout(200);
  expect(await soundEvents(page)).toHaveLength(finishedAt);

  await page.getByRole("button", { name: "เปิดเซอร์ไพรส์", exact: true }).click();
  await expect.poll(async () => (await soundEvents(page)).some(event => event.kind === "ui")).toBe(true);
  await expect(page.locator(".experience")).toHaveAttribute("data-scene", "greeting", { timeout: 15000 });
  const played = await soundEvents(page);
  const launches = played.filter(event => event.kind === "launch");
  const bursts = played.filter(event => event.kind === "burst" || event.kind === "finale");
  expect(launches).toHaveLength(fireworks.cues.length);
  expect(bursts).toHaveLength(fireworks.cues.length);
  fireworks.cues.forEach((cue, index) => {
    // DOM attributes describe the preceding animation frame (at most 80 ms).
    if (index > 0) expect(Math.abs(launches[index].elapsed - cue.at)).toBeLessThanOrEqual(85);
    expect(Math.abs(bursts[index].elapsed - cue.at - cue.burstAt)).toBeLessThanOrEqual(85);
  });
  expect(bursts.at(-1)!.kind).toBe("finale");

  await page.getByRole("button", { name: "เปิดภาพที่ซ่อนอยู่", exact: true }).click();
  await page.locator('[data-piece-id="r1-c1"]').focus(); await page.keyboard.press("Enter");
  await page.locator('[data-slot="1"]').focus(); await page.keyboard.press("Enter");
  await expect.poll(async () => (await soundEvents(page)).filter(event => event.kind === "mistake").length).toBe(1);
  await page.locator('[data-slot="0"]').focus(); await page.keyboard.press("Enter");
  await expect(page.locator('[data-slot="0"]')).toHaveAttribute("data-placed", "true");
  expect((await soundEvents(page)).filter(event => event.kind === "complete")).toHaveLength(0);
  await solve(page, "keyboard");
  await expect.poll(async () => (await soundEvents(page)).filter(event => event.kind === "complete").length).toBe(1);

  const contextState = () => page.evaluate(() => (window as unknown as { soundContext: BaseAudioContext }).soundContext.state);
  const contextTime = () => page.evaluate(() => (window as unknown as { soundContext: BaseAudioContext }).soundContext.currentTime);
  await page.getByRole("button", { name: "หยุดแอนิเมชัน" }).click();
  await expect.poll(contextState).toBe("suspended");
  const pausedAt = await contextTime(); await page.waitForTimeout(300);
  expect(await contextTime()).toBeCloseTo(pausedAt, 3);
  await page.getByRole("button", { name: "เล่นแอนิเมชัน" }).click();
  await expect.poll(contextState).toBe("running");
  await page.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, value: true }); document.dispatchEvent(new Event("visibilitychange")); });
  await expect.poll(contextState).toBe("suspended");
  await page.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, value: false }); document.dispatchEvent(new Event("visibilitychange")); });
  await expect.poll(contextState).toBe("running");
});
