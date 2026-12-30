type Track = { source: AudioBufferSourceNode; gain: GainNode };

/** Two overlapping plays of the same supplied recording, scheduled by audio time. */
export class LoopingMusic {
  private bus: GainNode;
  private tracks = new Set<Track>();
  private running = false;
  private nextStart = 0;
  private crossfade: number;

  constructor(private context: BaseAudioContext, private destination: AudioNode, private buffer: AudioBuffer, private volume: number, crossfadeSeconds: number) {
    this.bus = context.createGain(); this.bus.gain.value = volume;
    this.crossfade = Math.min(crossfadeSeconds, buffer.duration / 4);
  }

  start(when = this.context.currentTime + .02) {
    if (this.running) return;
    this.running = true; this.bus.connect(this.destination);
    this.bus.gain.cancelScheduledValues(this.context.currentTime);
    this.bus.gain.setValueAtTime(this.volume, this.context.currentTime);
    this.nextStart = Math.max(when, this.context.currentTime + .005);
    this.schedule(true); this.schedule(false);
  }

  private schedule(first: boolean) {
    const start = Math.max(this.nextStart, this.context.currentTime + .005);
    this.nextStart = start + this.buffer.duration - this.crossfade;
    const source = this.context.createBufferSource(), gain = this.context.createGain();
    source.buffer = this.buffer; source.connect(gain); gain.connect(this.bus);
    const fadeIn = Float32Array.from({ length: 129 }, (_, i) => Math.sin(i / 128 * Math.PI / 2));
    const fadeOut = Float32Array.from({ length: 129 }, (_, i) => Math.cos(i / 128 * Math.PI / 2));
    gain.gain.setValueCurveAtTime(fadeIn, start, first ? Math.min(.7, this.crossfade) : this.crossfade);
    gain.gain.setValueCurveAtTime(fadeOut, start + this.buffer.duration - this.crossfade, this.crossfade);
    const track = { source, gain }; this.tracks.add(track);
    source.onended = () => {
      source.disconnect(); gain.disconnect(); this.tracks.delete(track);
      // Keep the following play scheduled far ahead, without background timers.
      if (this.running) this.schedule(false);
    };
    source.start(start);
  }

  duck(seconds = .24, factor = .52) {
    if (!this.running) return;
    const now = this.context.currentTime, param = this.bus.gain;
    if (typeof param.cancelAndHoldAtTime === "function") param.cancelAndHoldAtTime(now);
    else { const held = param.value; param.cancelScheduledValues(now); param.setValueAtTime(held, now); }
    param.linearRampToValueAtTime(this.volume * factor, now + .015);
    param.setValueAtTime(this.volume * factor, now + .08);
    param.linearRampToValueAtTime(this.volume, now + seconds);
  }

  stop() {
    this.running = false;
    for (const track of this.tracks) { track.source.onended = null; try { track.source.stop(); } catch { /* Already ended. */ } track.source.disconnect(); track.gain.disconnect(); }
    this.tracks.clear(); this.bus.disconnect();
  }
}
