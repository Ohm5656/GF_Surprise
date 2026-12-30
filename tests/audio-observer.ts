import type { Page } from "@playwright/test";

export type AudioEvent = { kind: string; scene: string; elapsed: number; duration: number; time: number };

/** Observe real decoded Web Audio sources, without replacing playback with a mock. */
export async function observeAudio(page: Page) {
  await page.addInitScript(() => {
    const observed = window as unknown as { soundEvents: AudioEvent[]; decodedSounds: number; soundContext: BaseAudioContext | null; resumeAttempts: number };
    observed.soundEvents = []; observed.decodedSounds = 0; observed.soundContext = null; observed.resumeAttempts = 0;
    const resume = AudioContext.prototype.resume;
    AudioContext.prototype.resume = function () {
      observed.resumeAttempts++; observed.soundContext = this;
      return resume.call(this);
    };
    const decode = AudioContext.prototype.decodeAudioData;
    AudioContext.prototype.decodeAudioData = function (...args) {
      return decode.apply(this, args).then(buffer => { observed.decodedSounds++; return buffer; });
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      const duration = Math.round((this.buffer?.duration ?? 0) * 1000);
      const kinds: Record<number, string> = { 85: "typing", 500: "ui", 1060: "mistake", 1020: "complete", 260: "launch", 1140: "burst", 1370: "finale" };
      const root = document.querySelector(".experience");
      observed.soundContext = this.context;
      observed.soundEvents.push({ kind: kinds[duration] ?? "unknown", scene: root?.getAttribute("data-scene") ?? "", elapsed: Number(root?.getAttribute("data-elapsed") ?? 0), duration, time: this.context.currentTime });
      return start.apply(this, args);
    };
  });
}

export function soundEvents(page: Page) {
  return page.evaluate(() => (window as unknown as { soundEvents: AudioEvent[] }).soundEvents);
}
