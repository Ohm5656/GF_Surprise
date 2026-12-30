import { test, expect } from "@playwright/test";
import { observeAudio, soundEvents } from "./audio-observer";

test.use({ launchOptions: { args: ["--autoplay-policy=no-user-gesture-required"] } });

test("when autoplay is blocked, the normal opening button unlocks sound without an extra control", async ({ page }) => {
  // Emulate an activation-gated browser deterministically. Decoding, audio
  // buffers, source nodes and playback after activation remain native.
  await page.addInitScript(() => {
    const NativeAudioContext = window.AudioContext;
    window.AudioContext = class extends NativeAudioContext {
      constructor(options?: AudioContextOptions) { super(options); void super.suspend(); }
      resume() {
        if (!navigator.userActivation.isActive) return Promise.reject(new DOMException("User activation required", "NotAllowedError"));
        return super.resume();
      }
    };
  });
  await observeAudio(page);
  await page.goto("/");
  await expect.poll(() => page.evaluate(() => (window as unknown as { decodedSounds: number }).decodedSounds)).toBe(12);
  await expect.poll(() => page.evaluate(() => (window as unknown as { resumeAttempts: number }).resumeAttempts)).toBeGreaterThan(0);
  await expect(page.getByRole("button", { name: /เปิดเสียง|ปิดเสียง/ })).toHaveCount(0);
  expect(await soundEvents(page)).toHaveLength(0);
  await expect(page.locator("#intro-heading .handwritten-text")).toHaveAttribute("data-write-progress", "1.000");
  await page.getByRole("button", { name: "เปิดเซอร์ไพรส์", exact: true }).click();
  await expect.poll(async () => (await soundEvents(page)).some(event => event.kind === "ui")).toBe(true);
  await expect.poll(() => page.evaluate(() => (window as unknown as { soundContext: BaseAudioContext }).soundContext.state)).toBe("running");
  await expect.poll(async () => (await soundEvents(page)).filter(event => event.kind === "typing" && event.scene === "intro").length).toBe(10);
  await expect(page.locator(".experience")).toHaveAttribute("data-scene", "spark");
  expect((await soundEvents(page)).filter(event => event.kind === "typing" && event.scene === "intro")).toHaveLength(10);
});

test("unavailable audio still allows the existing opening button to continue", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "AudioContext", { configurable: true, value: undefined });
    Object.defineProperty(window, "webkitAudioContext", { configurable: true, value: undefined });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "เปิดเซอร์ไพรส์", exact: true }).click();
  await expect(page.locator(".experience")).toHaveAttribute("data-scene", "spark", { timeout: 5000 });
  await expect(page.getByRole("button", { name: /เปิดเสียง|ปิดเสียง/ })).toHaveCount(0);
});

test("intro waits for a warming audio clock before writing all ten audible letters", async ({ page }) => {
  await page.addInitScript(() => {
    const NativeAudioContext = window.AudioContext;
    const state = window as unknown as { audioClockReady: boolean };
    state.audioClockReady = false;
    window.AudioContext = class extends NativeAudioContext {
      get currentTime() { return state.audioClockReady ? super.currentTime : 0; }
    };
  });
  await observeAudio(page); await page.goto("/");
  await expect.poll(() => page.evaluate(() => (window as unknown as { decodedSounds: number }).decodedSounds)).toBe(12);
  await page.waitForTimeout(250);
  expect((await soundEvents(page)).filter(event => event.kind === "typing")).toHaveLength(0);
  await expect(page.locator("#intro-heading .handwritten-text")).toHaveAttribute("data-write-progress", "1.000");
  await page.evaluate(() => { (window as unknown as { audioClockReady: boolean }).audioClockReady = true; });
  await expect.poll(async () => (await soundEvents(page)).filter(event => event.kind === "typing" && event.scene === "intro").length).toBe(10);
  await expect(page.locator("#intro-heading .handwritten-text")).toHaveAttribute("data-write-progress", "1.000");
});
