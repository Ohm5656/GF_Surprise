/** Playback levels are intentionally lower for typing and overlapping fireworks. */
export const soundEffects = {
  "typing-a": { src: "/sounds/typing-a.wav", volume: .25 },
  "typing-b": { src: "/sounds/typing-b.wav", volume: .25 },
  "typing-c": { src: "/sounds/typing-c.wav", volume: .25 },
  "ui-open": { src: "/sounds/ui-open.wav", volume: .48 },
  mistake: { src: "/sounds/mistake.wav", volume: .38 },
  "puzzle-complete": { src: "/sounds/puzzle-complete.wav", volume: .58 },
  "firework-launch": { src: "/sounds/firework-launch.wav", volume: .28 },
  "firework-burst-a": { src: "/sounds/firework-burst-a.wav", volume: .38 },
  "firework-burst-b": { src: "/sounds/firework-burst-b.wav", volume: .40 },
  "firework-finale": { src: "/sounds/firework-finale.wav", volume: .48 },
} as const;
export type SoundName = keyof typeof soundEffects;
