import { test, expect } from "@playwright/test";

test.use({ launchOptions: { args: ["--autoplay-policy=no-user-gesture-required"] } });

test("music crossfades on native audio time, keeps looping after pause, and stops cleanly", async ({ page }) => {
  const { buildSync } = await import("esbuild");
  const bundle = buildSync({ stdin: { contents: `
    import {LoopingMusic} from './src/lib/looping-music';
    window.makeLoopProbe=async()=>{
      const context=new AudioContext(); await context.resume();
      const recording=await context.decodeAudioData(await (await fetch('/sounds/memory-music.mp3')).arrayBuffer());
      const buffer=context.createBuffer(recording.numberOfChannels,Math.round(recording.sampleRate*1.2),recording.sampleRate);
      for(let channel=0;channel<buffer.numberOfChannels;channel++)buffer.copyToChannel(recording.getChannelData(channel).subarray(0,buffer.length),channel);
      const starts=[],curves=[];
      const makeSource=context.createBufferSource.bind(context);
      context.createBufferSource=()=>{const source=makeSource();const start=source.start.bind(source);source.start=(when)=>{starts.push(when);start(when);};return source;};
      const makeGain=context.createGain.bind(context);
      context.createGain=()=>{const gain=makeGain();const curve=gain.gain.setValueCurveAtTime.bind(gain.gain);gain.gain.setValueCurveAtTime=(values,at,duration)=>{curves.push({values:[...values],at,duration});return curve(values,at,duration);};return gain;};
      const player=new LoopingMusic(context,context.destination,buffer,.1,.24);
      window.loopProbe={context,player,starts,curves};player.start();player.start();
    };
  `, resolveDir: process.cwd(), loader: "ts" }, bundle: true, write: false, platform: "browser", format: "iife" });
  await page.goto("/"); await page.addScriptTag({ content: bundle.outputFiles[0].text });
  await page.evaluate(() => (window as unknown as { makeLoopProbe: () => Promise<void> }).makeLoopProbe());
  type Probe = { context: AudioContext; player: { stop: () => void }; starts: number[]; curves: { values: number[]; at: number; duration: number }[] };
  const starts = () => page.evaluate(() => (window as unknown as { loopProbe: Probe }).loopProbe.starts);
  const initial = await starts(); expect(initial).toHaveLength(2);
  expect(initial[1] - initial[0]).toBeCloseTo(.96, 4);
  const curves = await page.evaluate(() => (window as unknown as { loopProbe: Probe }).loopProbe.curves);
  expect(curves[1].at).toBeCloseTo(curves[2].at, 4);
  curves[1].values.forEach((value, i) => expect(value ** 2 + curves[2].values[i] ** 2).toBeCloseTo(1, 5));
  await expect.poll(async () => (await starts()).length).toBeGreaterThanOrEqual(3);
  await page.evaluate(() => (window as unknown as { loopProbe: Probe }).loopProbe.context.suspend());
  const pausedStarts = (await starts()).length;
  await page.waitForTimeout(400); expect(await starts()).toHaveLength(pausedStarts);
  await page.evaluate(() => (window as unknown as { loopProbe: Probe }).loopProbe.context.resume());
  await expect.poll(async () => (await starts()).length).toBeGreaterThan(pausedStarts);
  const scheduled = await starts();
  scheduled.slice(1).forEach((time, i) => expect(time - scheduled[i]).toBeCloseTo(.96, 4));
  await page.evaluate(() => (window as unknown as { loopProbe: Probe }).loopProbe.player.stop());
  const stoppedStarts = (await starts()).length;
  await page.waitForTimeout(1300); expect(await starts()).toHaveLength(stoppedStarts);
  await page.evaluate(() => (window as unknown as { loopProbe: Probe }).loopProbe.context.close());
});
