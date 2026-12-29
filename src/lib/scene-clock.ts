import timeline from "@/config/motion/scene-timeline.json";
import romance from "@/config/motion/letter-memory-finale.json";

export type Scene = "intro" | "spark" | "fireworks" | "greeting" | "puzzle" | "puzzle-complete" | "memory-entrance" | "memory-float" | "memory-rail" | "memory-cta" | "letter-transition" | "letter" | "book-complete-hold" | "monthly-memory" | "finale-darken" | "finale-heart" | "finale-hold";
export const monthlyDuration = romance.entry.transitionToMonthOneMs + romance.monthlyMontage.months.reduce((total, month) => total + month.entranceMs + month.dwellMs + month.transitionMs, 0) + romance.ending.boardHoldMs;
export type ClockFrame = { scene: Scene; elapsed: number; total: number; delta: number; paused: boolean };
const state = (id: string) => timeline.states.find(s => s.id === id)!;
export const durations = {
  spark: Number(state("spark").duration), fireworks: Number(state("fireworks").duration),
  greeting: Number(state("greeting").duration), success: state("puzzle-complete").celebration!, hold: state("puzzle-complete").holdAfterCelebration!,
  entrance: Number(state("memory-entrance").duration), float: Number(state("memory-float").duration),
  morph: state("memory-rail").morph!, slide: state("memory-rail").slide!, letter: Number(state("letter-transition").duration),
};
const automatic: Partial<Record<Scene, [number, Scene]>> = {
  spark: [durations.spark, "fireworks"], fireworks: [durations.fireworks, "greeting"],
  "puzzle-complete": [durations.success + durations.hold, "memory-entrance"],
  "memory-entrance": [durations.entrance, "memory-float"], "memory-float": [durations.float, "memory-rail"],
  "memory-rail": [durations.morph + durations.slide, "memory-cta"], "letter-transition": [durations.letter, "letter"],
  "book-complete-hold": [romance.entry.holdAfterCompletionMs, "monthly-memory"],
  "monthly-memory": [monthlyDuration, "finale-darken"],
  "finale-darken": [romance.ending.darkenMs, "finale-heart"],
  "finale-heart": [Math.max(romance.ending.heartDrawMs, romance.ending.textStartAfterHeartMs + romance.ending.textRevealMs), "finale-hold"],
};

/** The sole animation frame and progression clock, shared by Canvas and photos. */
export class SceneClock {
  private value: ClockFrame = { scene: "intro", elapsed: 0, total: 0, delta: 0, paused: false };
  private listeners = new Set<() => void>();
  private frames = new Set<(frame: ClockFrame) => void>();
  private requestedPause = false;
  private hidden = false;
  private assetsReady = false;
  getSnapshot = () => this.value;
  subscribe = (callback: () => void) => { this.listeners.add(callback); return () => { this.listeners.delete(callback); }; };
  onFrame = (callback: (frame: ClockFrame) => void) => { this.frames.add(callback); return () => { this.frames.delete(callback); }; };
  private notify() { this.listeners.forEach(callback => callback()); }
  go = (scene: Scene) => { this.value = { ...this.value, scene, elapsed: 0, delta: 0 }; this.notify(); };
  reset = () => { this.requestedPause = false; this.value = { scene: "intro", elapsed: 0, total: 0, delta: 0, paused: this.hidden }; this.notify(); };
  pause = () => { this.requestedPause = !this.requestedPause; this.syncPause(); };
  setAssetsReady = (ready: boolean) => { this.assetsReady = ready; };
  private syncPause() { this.value = { ...this.value, paused: this.requestedPause || this.hidden, delta: 0 }; this.notify(); }
  start() {
    let raf = 0, previous = 0;
    const visibility = () => { this.hidden = document.hidden; previous = 0; this.syncPause(); };
    const tick = (time: number) => {
      const blocked = this.value.paused || document.hidden || (this.value.scene === "memory-entrance" && !this.assetsReady);
      const delta = blocked || !previous ? 0 : Math.min(80, time - previous);
      previous = time;
      let { scene, elapsed, total } = this.value;
      elapsed += delta; total += delta;
      const next = automatic[scene];
      if (next && elapsed >= next[0]) { elapsed -= next[0]; scene = next[1]; }
      this.value = { ...this.value, scene, elapsed, total, delta };
      this.frames.forEach(callback => callback(this.value));
      this.notify();
      raf = requestAnimationFrame(tick);
    };
    visibility(); document.addEventListener("visibilitychange", visibility); raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); document.removeEventListener("visibilitychange", visibility); };
  }
}
