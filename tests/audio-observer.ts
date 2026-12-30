import type { Page } from "@playwright/test";

export type AudioEvent = { kind: string; scene: string; elapsed: number; duration: number; time: number; scheduledAt: number; rate: number };
export type AudioStop = { kind: string; time: number };

/** Observe real decoded Web Audio sources, without replacing playback with a mock. */
export async function observeAudio(page: Page) {
  await page.addInitScript(() => {
    const observed = window as unknown as { soundEvents: AudioEvent[]; soundStops: AudioStop[]; decodedSounds: number; soundContext: BaseAudioContext | null; resumeAttempts: number };
    observed.soundEvents = []; observed.soundStops = []; observed.decodedSounds = 0; observed.soundContext = null; observed.resumeAttempts = 0;
    const sourceKinds = new WeakMap<AudioBufferSourceNode, string>();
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
      const kinds: Record<number, string> = { 85: "typing", 440: "whoosh", 500: "ui", 770: "camera", 1060: "mistake", 1020: "complete", 260: "launch", 1140: "burst", 1370: "finale" };
      const root = document.querySelector(".experience");
      observed.soundContext = this.context;
      const kind = duration > 100000 ? "music" : duration === 440 && root?.getAttribute("data-scene") === "memory-rail" ? "rail-start" : kinds[duration] ?? "unknown";
      sourceKinds.set(this, kind);
      observed.soundEvents.push({ kind, scene: root?.getAttribute("data-scene") ?? "", elapsed: Number(root?.getAttribute("data-elapsed") ?? 0), duration, time: this.context.currentTime, scheduledAt: args[0] ?? this.context.currentTime, rate: this.playbackRate.value });
      return start.apply(this, args);
    };
    const stop = AudioBufferSourceNode.prototype.stop;
    AudioBufferSourceNode.prototype.stop = function (...args) {
      observed.soundStops.push({ kind: sourceKinds.get(this) ?? "unknown", time: this.context.currentTime });
      return stop.apply(this, args);
    };
  });
}

export function soundEvents(page: Page) {
  return page.evaluate(() => (window as unknown as { soundEvents: AudioEvent[] }).soundEvents);
}

export function soundStops(page: Page) {
  return page.evaluate(() => (window as unknown as { soundStops: AudioStop[] }).soundStops);
}
