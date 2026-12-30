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
  await expect.poll(() => page.evaluate(() => (window as unknown as { decodedSounds: number }).decodedSounds)).toBe(10);
  await expect.poll(() => page.evaluate(() => (window as unknown as { resumeAttempts: number }).resumeAttempts)).toBeGreaterThan(0);
  await expect(page.getByRole("button", { name: /เปิดเสียง|ปิดเสียง/ })).toHaveCount(0);
  expect(await soundEvents(page)).toHaveLength(0);
  await page.getByRole("button", { name: "เปิดเซอร์ไพรส์", exact: true }).click();
  await expect.poll(async () => (await soundEvents(page)).some(event => event.kind === "ui")).toBe(true);
  await expect.poll(() => page.evaluate(() => (window as unknown as { soundContext: BaseAudioContext }).soundContext.state)).toBe("running");
  await expect(page.locator(".experience")).toHaveAttribute("data-scene", "spark");
});
