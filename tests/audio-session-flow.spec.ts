import { test, expect } from "@playwright/test";
import { observeAudio, soundEvents } from "./audio-observer";

test.use({ launchOptions: { args: ["--autoplay-policy=no-user-gesture-required"] } });

type SessionProbe = { value: string; createdWith: string[]; resumedWith: string[] };

test("media playback category is selected before audio starts and restored on resume", async ({ page }) => {
  // Emulate Safari's category requirement; decoding and sound playback stay native.
  await page.addInitScript(() => {
    const probe: SessionProbe = { value: "auto", createdWith: [], resumedWith: [] };
    (window as unknown as { sessionProbe: SessionProbe }).sessionProbe = probe;
    Object.defineProperty(navigator, "audioSession", { configurable: true, value: {
      get type() { return probe.value; },
      set type(value: string) { probe.value = value; },
    } });
    const NativeAudioContext = window.AudioContext;
    window.AudioContext = class extends NativeAudioContext {
      constructor(options?: AudioContextOptions) {
        if (probe.value !== "playback") throw new Error("Audio created without media playback category");
        super(options); probe.createdWith.push(probe.value); void super.suspend();
      }
      resume() {
        probe.resumedWith.push(probe.value);
        if (probe.value !== "playback") return Promise.reject(new Error("Audio resumed without media playback category"));
        return super.resume();
      }
    };
  });
  await observeAudio(page); await page.goto("/");
  const probe = () => page.evaluate(() => (window as unknown as { sessionProbe: SessionProbe }).sessionProbe);
  const contextState = () => page.evaluate(() => (window as unknown as { soundContext: BaseAudioContext }).soundContext.state);
  await expect.poll(async () => (await soundEvents(page)).filter(event => event.kind === "typing").length).toBe(10);
  expect((await probe()).createdWith).toEqual(["playback"]);
  await page.getByRole("button", { name: "เปิดเซอร์ไพรส์", exact: true }).click();
  await expect.poll(async () => (await soundEvents(page)).some(event => event.kind === "ui")).toBe(true);
  await page.getByRole("button", { name: "หยุดแอนิเมชัน" }).click();
  await expect.poll(contextState).toBe("suspended");
  await page.evaluate(() => { (window as unknown as { sessionProbe: SessionProbe }).sessionProbe.value = "ambient"; });
  await page.getByRole("button", { name: "เล่นแอนิเมชัน" }).click();
  await expect.poll(contextState).toBe("running");
  expect((await probe()).value).toBe("playback");
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true }); document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect.poll(contextState).toBe("suspended");
  await page.evaluate(() => {
    (window as unknown as { sessionProbe: SessionProbe }).sessionProbe.value = "auto";
    Object.defineProperty(document, "hidden", { configurable: true, value: false }); document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect.poll(contextState).toBe("running");
  const completed = await probe();
  expect(completed.value).toBe("playback");
  expect(completed.resumedWith.length).toBeGreaterThanOrEqual(3);
  expect(completed.resumedWith.every(value => value === "playback")).toBe(true);
  await expect(page.getByRole("button", { name: /เปิดเสียง|ปิดเสียง/ })).toHaveCount(0);
});

for (const availability of ["missing", "getter-throws", "setter-throws"] as const) {
  test(`ordinary audio still plays when Audio Session API is ${availability}`, async ({ page }) => {
    await page.addInitScript(mode => {
      const descriptor: PropertyDescriptor = mode === "missing" ? { value: undefined }
        : mode === "getter-throws" ? { get() { throw new Error("Audio Session access denied"); } }
        : { value: { get type() { return "auto"; }, set type(_value: string) { throw new Error("Read-only audio session"); } } };
      Object.defineProperty(navigator, "audioSession", { configurable: true, ...descriptor });
    }, availability);
    await observeAudio(page); await page.goto("/");
    await expect.poll(async () => (await soundEvents(page)).filter(event => event.kind === "typing").length).toBe(10);
    await page.getByRole("button", { name: "เปิดเซอร์ไพรส์", exact: true }).click();
    await expect.poll(async () => (await soundEvents(page)).some(event => event.kind === "ui")).toBe(true);
    await expect(page.locator(".experience")).toHaveAttribute("data-scene", "spark");
  });
}

test("disposing audio returns the page to its previous session category", async ({ page }) => {
  const { buildSync } = await import("esbuild");
  const result = buildSync({ stdin: { contents: `
    import {ExperienceAudio} from './src/lib/experience-audio';
    window.probeSessionCleanup = () => {
      const session = {type:'ambient'};
      Object.defineProperty(navigator,'audioSession',{configurable:true,value:session});
      const audio = new ExperienceAudio(); audio.unlock();
      const during = session.type;
      audio.dispose(); audio.dispose();
      return {during, after:session.type};
    };
  `, resolveDir: process.cwd(), loader: "ts" }, bundle: true, write: false, platform: "browser", format: "iife" });
  await page.goto("/"); await page.locator("#intro-heading").waitFor();
  await page.addScriptTag({ content: result.outputFiles[0].text });
  expect(await page.evaluate(() => (window as unknown as { probeSessionCleanup: () => { during: string; after: string } }).probeSessionCleanup())).toEqual({ during: "playback", after: "ambient" });
});
