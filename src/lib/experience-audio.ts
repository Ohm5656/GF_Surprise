import { backgroundMusic, soundEffects, type SoundName } from "@/config/sound-effects";
import { LoopingMusic } from "./looping-music";

type PlayingSound = { name: SoundName; source: AudioBufferSourceNode; gain: GainNode; pan?: StereoPannerNode; typing: boolean; firework: boolean };
type BrowserAudioSession = { type: string };

/** Only user-provided, pretrimmed effects; sources share the scene's pause state. */
export class ExperienceAudio {
  private context: AudioContext | null = null;
  private audioSession: BrowserAudioSession | null = null;
  private previousSessionType: string | null = null;
  private master: GainNode | null = null;
  private buffers = new Map<SoundName, AudioBuffer>();
  private active = new Set<PlayingSound>();
  private loadingEffects = new Map<SoundName, Promise<void>>();
  private musicBuffer: AudioBuffer | null = null;
  private loadingMusic: Promise<void> | null = null;
  private music: LoopingMusic | null = null;
  private musicRequested = false;
  private requests = new AbortController();
  private resuming: Promise<void> | null = null;
  private listeners = new Set<() => void>();
  private paused = false;
  private scene = "intro";
  private generation = 0;
  private keyIndex = 0;
  private lastKeyAt = -1;
  private lastTypingEndAt = 0;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  getTypingReady = () => !this.paused && this.context?.state === "running" && this.context.currentTime > 0 && (["typing-a", "typing-b", "typing-c"] as const).some(name => this.buffers.has(name));
  isTypingLoading = () => (["typing-a", "typing-b", "typing-c"] as const).some(name => this.loadingEffects.has(name)) || Boolean(this.context && this.context.state !== "closed" && this.context.currentTime === 0);
  private notify = () => { this.listeners.forEach(listener => listener()); };

  private configurePlaybackSession() {
    try {
      const session = (navigator as Navigator & { audioSession?: BrowserAudioSession }).audioSession;
      if (!session) return;
      if (this.audioSession !== session) {
        this.audioSession = session;
        this.previousSessionType = session.type;
      }
      // Safari otherwise treats Web Audio as ambient and follows the silent switch.
      if (session.type !== "playback") session.type = "playback";
    } catch { /* This optional API must never prevent ordinary audio playback. */ }
  }

  private ensureContext() {
    if (this.context) return this.context;
    try {
      const Constructor = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Constructor) throw new Error("Web Audio unavailable");
      this.configurePlaybackSession();
      this.context = new Constructor({ latencyHint: "interactive" });
      this.context.onstatechange = () => { this.notify(); this.tryStartMusic(); };
      this.master = this.context.createGain(); this.master.gain.value = .8;
      const compressor = this.context.createDynamicsCompressor();
      compressor.threshold.value = -12; compressor.knee.value = 18; compressor.ratio.value = 4;
      compressor.attack.value = .003; compressor.release.value = .15;
      this.master.connect(compressor); compressor.connect(this.context.destination);
      return this.context;
    } catch { return null; }
  }

  prepare = () => {
    const context = this.ensureContext();
    if (!context) return Promise.resolve();
    // Per-file promises coalesce requests; an unrelated slow file must not
    // prevent retrying another effect that already failed.
    return Promise.allSettled((Object.keys(soundEffects) as SoundName[]).map(name => this.loadEffect(name))).then(() => undefined);
  };

  private loadEffect(name: SoundName): Promise<void> {
    if (this.buffers.has(name)) return Promise.resolve();
    const pending = this.loadingEffects.get(name); if (pending) return pending;
    const context = this.ensureContext(); if (!context) return Promise.resolve();
    const loading = (async () => {
      const response = await fetch(soundEffects[name].src, { signal: this.requests.signal });
      if (!response.ok) throw new Error(`Sound unavailable: ${name}`);
      const decoded = await context.decodeAudioData(await response.arrayBuffer());
      if (this.context === context) { this.buffers.set(name, decoded); this.notify(); }
    })().finally(() => { if (this.context === context) this.loadingEffects.delete(name); });
    this.loadingEffects.set(name, loading); return loading;
  }

  prepareMusic = () => {
    if (this.musicBuffer) return Promise.resolve();
    if (this.loadingMusic) return this.loadingMusic;
    const context = this.ensureContext(); if (!context) return Promise.resolve();
    this.loadingMusic = (async () => {
      const response = await fetch(backgroundMusic.src, { signal: this.requests.signal });
      if (!response.ok) throw new Error("Music unavailable");
      const buffer = await context.decodeAudioData(await response.arrayBuffer());
      if (this.context === context) { this.musicBuffer = buffer; this.tryStartMusic(); }
    })().catch(() => { /* Retry on the next ordinary interaction; keep the story usable. */ }).finally(() => { if (this.context === context) this.loadingMusic = null; });
    return this.loadingMusic;
  };

  requestMusic = () => { this.musicRequested = true; this.tryStartMusic(); void this.prepareMusic(); };
  private tryStartMusic() {
    if (!this.musicRequested || this.music || !this.musicBuffer || !this.master || this.paused || document.hidden || this.context?.state !== "running") return;
    this.music = new LoopingMusic(this.context, this.master, this.musicBuffer, backgroundMusic.volume, backgroundMusic.crossfadeSeconds);
    this.music.start(Math.max(this.context.currentTime + .02, this.lastTypingEndAt + .02));
  }

  // Try autoplay on mount, and retry synchronously on ordinary pointer/key input
  // when the browser requires user activation. There is no separate sound toggle.
  unlock = () => {
    const context = this.ensureContext();
    if (context && !this.paused) {
      this.configurePlaybackSession();
      this.resuming = context.state === "running" ? Promise.resolve() : context.resume().then(() => this.tryStartMusic()).catch(() => { /* Retry on the next ordinary interaction. */ });
    }
    void this.prepare();
    if (this.musicRequested) void this.prepareMusic();
  };

  setPaused = (paused: boolean) => {
    if (this.paused === paused) return;
    this.paused = paused; this.generation++;
    this.notify();
    const context = this.context;
    if (!context || context.state === "closed") return;
    if (paused) void context.suspend().catch(() => {});
    else {
      this.configurePlaybackSession();
      this.resuming = context.resume().then(() => this.tryStartMusic()).catch(() => {});
    }
  };

  setScene = (scene: string) => {
    if (this.scene === scene) return;
    const previous = this.scene;
    this.scene = scene; this.generation++; this.lastKeyAt = -1;
    this.stopTyping();
    if (scene === "intro") this.stopAll();
    if (scene === "spark") void this.prepareMusic();
    if (previous === "greeting" && scene !== "intro") this.requestMusic();
    if (scene !== "fireworks" && scene !== "greeting") {
      for (const item of this.active) if (item.firework) this.stop(item);
    }
    if (scene !== "memory-rail") for (const item of this.active) if (item.name === "rail-start") this.stop(item);
  };

  play = (name: SoundName, pan = 0, rate = 1) => {
    if (this.paused || document.hidden) return;
    const context = this.context;
    if (context?.state === "running" && this.buffers.has(name)) { this.start(name, pan, rate); return; }
    // Allow the first click's chime to finish loading, but never replay stale cues.
    const requestedAt = performance.now(), generation = this.generation;
    const maxDelay = name === "photo-whoosh" || name === "memory-insert" || name === "rail-start" || name.startsWith("typing-") ? 120 : name.startsWith("firework-") ? 250 : 1200;
    void Promise.all([this.loadEffect(name), this.resuming]).then(() => {
      if (generation === this.generation && performance.now() - requestedAt < maxDelay && !this.paused && !document.hidden && this.context?.state === "running") this.start(name, pan, rate);
    }).catch(() => { /* A missing effect must not break its button's action. */ });
  };

  private start(name: SoundName, position: number, rate: number) {
    const context = this.context, buffer = this.buffers.get(name);
    if (!context || !buffer || !this.master) return;
    if (name === "mistake" || name === "ui-open") for (const playing of this.active) if (playing.name === name) this.stop(playing);
    const source = context.createBufferSource(), gain = context.createGain();
    source.buffer = buffer; source.playbackRate.value = rate; gain.gain.value = soundEffects[name].volume;
    if (name === "memory-insert") this.music?.duck(.35, .7);
    if (name === "rail-start") this.music?.duck(buffer.duration, .7);
    const pan = typeof context.createStereoPanner === "function" ? context.createStereoPanner() : undefined;
    source.connect(gain);
    if (pan) { pan.pan.value = Math.max(-.65, Math.min(.65, position)); gain.connect(pan); pan.connect(this.master); }
    else gain.connect(this.master);
    const item: PlayingSound = { name, source, gain, pan, typing: name.startsWith("typing-"), firework: name.startsWith("firework-") };
    this.active.add(item);
    if (item.typing) this.lastTypingEndAt = context.currentTime + buffer.duration / rate;
    source.onended = () => { source.disconnect(); gain.disconnect(); pan?.disconnect(); this.active.delete(item); };
    source.start();
  }

  type = (letter: string) => {
    if (!letter.trim() || !this.context || this.context.currentTime - this.lastKeyAt < .035) return;
    this.lastKeyAt = this.context.currentTime;
    const available = (["typing-a", "typing-b", "typing-c"] as const).filter(name => this.buffers.has(name));
    if (!available.length) return;
    this.music?.duck(); this.play(available[this.keyIndex++ % available.length]);
  };

  private stop(item: PlayingSound) { try { item.source.stop(); } catch { /* Already ended. */ } this.active.delete(item); }
  stopTyping = () => { for (const item of this.active) if (item.typing) this.stop(item); };
  stopAll = () => { this.generation++; for (const item of this.active) this.stop(item); this.musicRequested = false; this.music?.stop(); this.music = null; this.lastTypingEndAt = 0; };
  dispose = () => {
    this.stopAll(); const context = this.context; this.context = null; this.master = null;
    this.buffers.clear(); this.resuming = null;
    this.requests.abort(); this.requests = new AbortController(); this.loadingEffects.clear(); this.musicBuffer = null; this.loadingMusic = null;
    if (context) context.onstatechange = null;
    if (context && context.state !== "closed") void context.close().catch(() => {});
    try {
      if (this.audioSession?.type === "playback" && this.previousSessionType !== null && this.previousSessionType !== "playback") this.audioSession.type = this.previousSessionType;
    } catch { /* Some embedded browsers expose an unusable Audio Session API. */ }
    this.audioSession = null; this.previousSessionType = null;
  };
}
