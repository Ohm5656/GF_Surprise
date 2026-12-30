import { test, expect } from "@playwright/test";
import { observeAudio, soundEvents } from "./audio-observer";
import { assertNoOverflow } from "./helpers";

test.use({ launchOptions: { args: ["--autoplay-policy=no-user-gesture-required"] } });

test("letter uses one indented paragraph, breathes between phrases, and pauses sound with writing", async ({ page }, testInfo) => {
  const { buildSync } = await import("esbuild");
  const script = buildSync({ stdin: { contents: `
    import React,{useEffect,useSyncExternalStore} from 'react';
    import {createRoot} from 'react-dom/client';
    import {LetterSequence} from './src/components/surprise-experience';
    import {SceneClock} from './src/lib/scene-clock';
    import {ExperienceAudioContext,useExperienceAudio} from './src/lib/use-experience-audio';
    import {surprise} from './src/config/surprise';
    import {createLetterWriting,visibleLetterCount} from './src/lib/letter-writing';
    const text=surprise.letter.paragraphs.join(' ');
    const writing=createLetterWriting(text,surprise.timing.typingGraphemeMs,surprise.letter.paragraphs);
    window.writingProbe={duration:writing.at.at(-1),oldDuration:writing.letters.length*45,
      beforeFirst:visibleLetterCount(writing.at,writing.at[0]-1),
      afterFirst:visibleLetterCount(writing.at,writing.at[0]),
      afterLast:visibleLetterCount(writing.at,writing.at.at(-1)),length:writing.letters.length};
    const clock=new SceneClock();clock.go('letter');
    function Harness(){
      const audio=useExperienceAudio(clock);
      const frame=useSyncExternalStore(clock.subscribe,clock.getSnapshot,clock.getSnapshot);
      useEffect(()=>clock.start(),[]);
      return <ExperienceAudioContext.Provider value={audio}>
        <div className={'experience scene-'+frame.scene} data-scene={frame.scene} data-elapsed={Math.round(frame.elapsed)}>
          <div className="night-sky"><div className="skyline"/></div>
          <main className="main-stage"><LetterSequence clock={clock} frame={frame} reducedMotion={false}/></main>
          <button className="motion-button" onClick={clock.pause}>Probe pause</button>
        </div>
      </ExperienceAudioContext.Provider>
    }
    const host=document.createElement('div');document.body.replaceChildren(host);createRoot(host).render(<Harness/>);
  `, resolveDir: process.cwd(), loader: "tsx" }, bundle: true, write: false, platform: "browser", format: "iife", define: { "process.env.NODE_ENV": '"production"' } });
  await observeAudio(page); await page.goto("/");
  await expect.poll(async () => (await soundEvents(page)).filter(event => event.kind === "typing" && event.scene === "intro").length).toBe(10);
  await expect(page.locator("#intro-heading .handwritten-text")).toHaveAttribute("data-write-progress", "1.000");
  await page.addScriptTag({ content: script.outputFiles[0].text });
  const body = page.getByTestId("letter-body");
  await expect.poll(async () => Number(await body.getAttribute("data-visible-count"))).toBeGreaterThan(8);
  await expect(page.getByRole("button", { name: "ไปต่อ", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Probe pause" }).click();
  const pausedAt = await body.getAttribute("data-visible-count");
  const keysAtPause = (await soundEvents(page)).filter(event => event.kind === "typing" && event.scene === "letter").length;
  await page.waitForTimeout(450);
  await expect(body).toHaveAttribute("data-visible-count", pausedAt!);
  expect((await soundEvents(page)).filter(event => event.kind === "typing" && event.scene === "letter")).toHaveLength(keysAtPause);
  await page.getByRole("button", { name: "Probe pause" }).click();
  await expect(body).toHaveAttribute("data-finished", "true", { timeout: 45000 });
  const prose = body.locator(".letter-prose");
  expect(await prose.textContent()).not.toMatch(/\n/);
  const indent = await prose.evaluate(node => parseFloat(getComputedStyle(node).textIndent));
  expect(indent).toBeGreaterThan(15);
  expect(indent).toBeLessThan(35);
  await expect(prose).toHaveCSS("margin-top", "0px");
  await assertNoOverflow(page);
  await page.screenshot({ path: `test-results/letter-rhythm-${testInfo.project.name}.png`, fullPage: true });
  const timing = await page.evaluate(() => (window as unknown as { writingProbe: { duration: number; oldDuration: number; beforeFirst: number; afterFirst: number; afterLast: number; length: number } }).writingProbe);
  expect(timing.beforeFirst).toBe(0); expect(timing.afterFirst).toBe(1); expect(timing.afterLast).toBe(timing.length);
  expect(timing.duration).toBeGreaterThan(timing.oldDuration * 1.2);
  expect(timing.duration).toBeLessThan(timing.oldDuration * 1.8);
  const keys = (await soundEvents(page)).filter(event => event.kind === "typing" && event.scene === "letter");
  expect(keys.length).toBeGreaterThan(150);
  const gaps = keys.slice(1).map((event, index) => event.time - keys[index].time);
  expect(gaps.some(gap => gap < .09)).toBe(true);
  expect(gaps.filter(gap => gap > .3).length).toBeGreaterThanOrEqual(4);
  await expect(page.getByRole("button", { name: "ไปต่อ", exact: true })).toBeVisible();
  await page.waitForTimeout(2200);
  await expect(page.locator(".experience")).toHaveAttribute("data-scene", "book-complete-hold");
  await page.getByRole("button", { name: "ไปต่อ", exact: true }).click();
  await expect(page.locator(".experience")).toHaveAttribute("data-scene", "monthly-memory");
});
