"use client";

import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ExperienceAudio } from "./experience-audio";
import type { SceneClock } from "./scene-clock";

export const ExperienceAudioContext = createContext<ExperienceAudio | null>(null);
export const useAudioEffects = () => useContext(ExperienceAudioContext);

export function useExperienceAudio(clock: SceneClock) {
  const [audio] = useState(() => new ExperienceAudio());
  const state = useSyncExternalStore(audio.subscribe, audio.getSnapshot, audio.getSnapshot);
  useEffect(() => {
    void audio.prepare();
    const sync = () => { const frame = clock.getSnapshot(); audio.setPaused(frame.paused || document.hidden); audio.setScene(frame.scene); };
    sync(); const unsubscribe = clock.subscribe(sync);
    return () => { unsubscribe(); audio.dispose(); };
  }, [audio, clock]);
  return { audio, ...state };
}

/** Emit a short key sample only when a new visible grapheme is actually written. */
export function useTypingSound(letters: string[], count: number, enabled: boolean) {
  const audio = useAudioEffects();
  const previous = useRef({ letters, count: 0 });
  useEffect(() => {
    const before = previous.current.letters === letters ? previous.current.count : 0;
    previous.current = { letters, count };
    if (!enabled) { audio?.stopTyping(); return; }
    if (count > before && count - before <= 4 && !document.hidden) audio?.type(letters[count - 1] ?? "");
  }, [audio, letters, count, enabled]);
  useEffect(() => () => audio?.stopTyping(), [audio]);
}
