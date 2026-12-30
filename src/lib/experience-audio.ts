import { soundEffects, type SoundName } from "@/config/sound-effects";

type PlayingSound = { name: SoundName; source: AudioBufferSourceNode; gain: GainNode; pan?: StereoPannerNode; typing: boolean; firework: boolean };

/** Only user-provided, pretrimmed effects; sources share the scene's pause state. */
export class ExperienceAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private buffers = new Map<SoundName, AudioBuffer>();
  private active = new Set<PlayingSound>();
  private preparing: Promise<void> | null = null;
  private resuming: Promise<void> | null = null;
  private listeners = new Set<() => void>();
  private paused = false;
  private scene = "intro";
  private generation = 0;
  private keyIndex = 0;
  private lastKeyAt = -1;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  getTypingReady = () => !this.paused && this.context?.state === "running" && (["typing-a", "typing-b", "typing-c"] as const).every(name => this.buffers.has(name));
  private notify = () => { this.listeners.forEach(listener => listener()); };

  private ensureContext() {
    if (this.context) return this.context;
    try {
      const Constructor = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Constructor) throw new Error("Web Audio unavailable");
      this.context = new Constructor({ latencyHint: "interactive" });
      this.context.onstatechange = this.notify;
      this.master = this.context.createGain(); this.master.gain.value = .8;
      const compressor = this.context.createDynamicsCompressor();
      compressor.threshold.value = -12; compressor.knee.value = 18; compressor.ratio.value = 4;
      compressor.attack.value = .003; compressor.release.value = .15;
      this.master.connect(compressor); compressor.connect(this.context.destination);
      return this.context;
    } catch { return null; }
  }

  prepare = () => {
    if (this.preparing) return this.preparing;
    const context = this.ensureContext();
    if (!context) return Promise.resolve();
    this.preparing = Promise.allSettled(Object.entries(soundEffects).map(async ([name, item]) => {
      const response = await fetch(item.src);
      if (!response.ok) throw new Error(`Sound unavailable: ${name}`);
      const decoded = await context.decodeAudioData(await response.arrayBuffer());
      if (this.context === context) { this.buffers.set(name as SoundName, decoded); this.notify(); }
    })).then(() => undefined);
    return this.preparing;
  };

  // Try autoplay on mount, and retry synchronously on ordinary pointer/key input
  // when the browser requires user activation. There is no separate sound toggle.
  unlock = () => {
    const context = this.ensureContext();
    if (context && !this.paused) {
      this.resuming = context.resume().catch(() => { /* Retry on the next ordinary interaction. */ });
    }
    void this.prepare();
  };

  setPaused = (paused: boolean) => {
    if (this.paused === paused) return;
    this.paused = paused; this.generation++;
    this.notify();
    const context = this.context;
    if (!context || context.state === "closed") return;
    if (paused) void context.suspend().catch(() => {});
    else this.resuming = context.resume().catch(() => {});
  };

  setScene = (scene: string) => {
    if (this.scene === scene) return;
    this.scene = scene; this.generation++; this.lastKeyAt = -1;
    this.stopTyping();
    if (scene === "intro") this.stopAll();
    if (scene !== "fireworks" && scene !== "greeting") {
      for (const item of this.active) if (item.firework) this.stop(item);
    }
  };

  play = (name: SoundName, pan = 0) => {
    if (this.paused || document.hidden) return;
    const context = this.context;
    if (context?.state === "running" && this.buffers.has(name)) { this.start(name, pan); return; }
    // Allow the first click's chime to finish loading, but never replay stale cues.
    const requestedAt = performance.now(), generation = this.generation;
    void Promise.all([this.prepare(), this.resuming]).then(() => {
      if (generation === this.generation && performance.now() - requestedAt < 250 && !this.paused && !document.hidden && this.context?.state === "running") this.start(name, pan);
    });
  };

  private start(name: SoundName, position: number) {
    const context = this.context, buffer = this.buffers.get(name);
    if (!context || !buffer || !this.master) return;
    if (name === "mistake" || name === "ui-open") for (const playing of this.active) if (playing.name === name) this.stop(playing);
    const source = context.createBufferSource(), gain = context.createGain();
    source.buffer = buffer; gain.gain.value = soundEffects[name].volume;
    const pan = typeof context.createStereoPanner === "function" ? context.createStereoPanner() : undefined;
    source.connect(gain);
    if (pan) { pan.pan.value = Math.max(-.65, Math.min(.65, position)); gain.connect(pan); pan.connect(this.master); }
    else gain.connect(this.master);
    const item: PlayingSound = { name, source, gain, pan, typing: name.startsWith("typing-"), firework: name.startsWith("firework-") };
    this.active.add(item);
    source.onended = () => { source.disconnect(); gain.disconnect(); pan?.disconnect(); this.active.delete(item); };
    source.start();
  }

  type = (letter: string) => {
    if (!letter.trim() || !this.context || this.context.currentTime - this.lastKeyAt < .035) return;
    this.lastKeyAt = this.context.currentTime;
    const name = (["typing-a", "typing-b", "typing-c"] as const)[this.keyIndex++ % 3];
    this.play(name);
  };

  private stop(item: PlayingSound) { try { item.source.stop(); } catch { /* Already ended. */ } this.active.delete(item); }
  stopTyping = () => { for (const item of this.active) if (item.typing) this.stop(item); };
  stopAll = () => { this.generation++; for (const item of this.active) this.stop(item); };
  dispose = () => {
    this.stopAll(); const context = this.context; this.context = null; this.master = null;
    this.buffers.clear(); this.preparing = null; this.resuming = null;
    if (context) context.onstatechange = null;
    if (context && context.state !== "closed") void context.close().catch(() => {});
  };
}
