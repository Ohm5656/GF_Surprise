import { test, expect } from "@playwright/test";
import { observeAudio, soundEvents } from "./audio-observer";
import { solve } from "./helpers";
import fireworks from "../src/config/motion/fireworks-presets.json";
import paths from "../src/config/motion/collage-paths.json";
import { backgroundMusic } from "../src/config/sound-effects";
import { durations } from "../src/lib/scene-clock";

test.use({ launchOptions: { args: ["--autoplay-policy=no-user-gesture-required"] } });

test("effects autoplay without a sound toggle, type the greeting, follow fireworks, pause, and distinguish puzzle outcomes", async ({ page }) => {
  await observeAudio(page);
  await page.goto("/");
  await expect.poll(() => page.evaluate(() => (window as unknown as { decodedSounds: number }).decodedSounds)).toBe(13);
  await expect(page.getByRole("button", { name: /เปิดเสียง|ปิดเสียง/ })).toHaveCount(0);
  await expect.poll(async () => (await soundEvents(page)).filter(event => event.kind === "typing").length).toBeGreaterThan(0);
  await expect(page.locator("#intro-heading .handwritten-text")).toHaveAttribute("data-write-progress", "1.000");
  expect((await soundEvents(page)).filter(event => event.kind === "typing" && event.scene === "intro")).toHaveLength(10);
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

  await expect(page.locator('.celebration-scene .handwritten-text[data-write-progress="1.000"]')).toHaveCount(3);
  const greetingKeys = (await soundEvents(page)).filter(event => event.kind === "typing" && event.scene === "greeting");
  expect(greetingKeys.some(event => event.elapsed < 900)).toBe(true);
  expect(greetingKeys.some(event => event.elapsed >= 1000 && event.elapsed < 1700)).toBe(true);
  expect(greetingKeys.some(event => event.elapsed >= 1750)).toBe(true);
  await expect.poll(async () => (await soundEvents(page)).filter(event => event.kind === "music").length).toBe(2);
  const music = (await soundEvents(page)).filter(event => event.kind === "music");
  const lastKey = greetingKeys.at(-1)!;
  expect(music[0].scheduledAt).toBeGreaterThanOrEqual(lastKey.time + lastKey.duration / 1000);
  expect(music[1].scheduledAt - music[0].scheduledAt).toBeCloseTo(music[0].duration / 1000 - backgroundMusic.crossfadeSeconds, 2);
  await page.screenshot({ path: `test-results/greeting-with-typing-${test.info().project.name}.png` });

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
  expect((await soundEvents(page)).filter(event => event.kind === "music")).toHaveLength(2);
  await expect(page.locator(".experience")).toHaveAttribute("data-scene", "memory-entrance");
  await expect.poll(async () => (await soundEvents(page)).filter(event => event.kind === "whoosh").length).toBe(16);
  const whooshes = (await soundEvents(page)).filter(event => event.kind === "whoosh");
  paths.cards.forEach((path, index) => {
    expect(Math.abs(whooshes[index].elapsed - path.landAtMs - path.flightDurationMs * .32)).toBeLessThanOrEqual(120);
    expect(whooshes[index].rate).toBeCloseTo([.92, 1, 1.06, .96][index % 4], 5);
  });
  expect((await soundEvents(page)).filter(event => event.kind === "rail-start")).toHaveLength(0);
  await expect.poll(async () => (await soundEvents(page)).filter(event => event.kind === "rail-start").length).toBe(1);
  const railCue = (await soundEvents(page)).find(event => event.kind === "rail-start")!;
  expect(railCue.scene).toBe("memory-rail");
  expect(Math.abs(railCue.elapsed - durations.morph)).toBeLessThanOrEqual(120);
  await page.getByRole("button", { name: "หยุดแอนิเมชัน" }).click();
  await expect.poll(contextState).toBe("suspended");
  const railPausedAt = await contextTime();
  const photoPosition = await page.locator(".motion-photo").first().getAttribute("style");
  await page.waitForTimeout(300);
  expect(await contextTime()).toBeCloseTo(railPausedAt, 3);
  await expect(page.locator(".motion-photo").first()).toHaveAttribute("style", photoPosition!);
  await page.getByRole("button", { name: "เล่นแอนิเมชัน" }).click();
  await expect.poll(contextState).toBe("running");
  await expect(page.locator(".experience")).toHaveAttribute("data-scene", "memory-cta", { timeout: 15000 });
  expect((await soundEvents(page)).filter(event => event.kind === "rail-start")).toHaveLength(1);
});
