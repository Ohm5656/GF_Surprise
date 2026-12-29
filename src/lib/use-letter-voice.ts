"use client";

import { useEffect, useRef, useState } from "react";
import type { SceneClock } from "./scene-clock";

/** Plays only a future user-supplied track; null creates no audio element. */
export function useLetterVoice(clock: SceneClock, voiceSrc: string | null, voiceStartOffsetMs: number, onVoiceEnded?: () => void) {
  const [ended, setEnded] = useState(!voiceSrc);
  const [error, setError] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const attempt = useRef(false);
  const finished = useRef(!voiceSrc);
  useEffect(() => {
    if (!voiceSrc) return;
    const audio = new Audio(voiceSrc); audio.preload = "auto"; audioRef.current = audio;
    audio.onended = () => { finished.current = true; setEnded(true); onVoiceEnded?.(); };
    audio.onerror = () => { attempt.current = true; setError(true); };
    const unsubscribe = clock.subscribe(() => {
      const frame = clock.getSnapshot();
      if (finished.current) return;
      if (frame.paused || document.hidden || frame.scene !== "letter") { audio.pause(); attempt.current = false; return; }
      if (frame.elapsed < voiceStartOffsetMs || audio.ended || attempt.current) return;
      attempt.current = true;
      void audio.play().catch(() => { setBlocked(true); });
    });
    return () => { unsubscribe(); audio.onended = null; audio.onerror = null; audio.pause(); audio.removeAttribute("src"); audio.load(); audioRef.current = null; };
  }, [clock, voiceSrc, voiceStartOffsetMs, onVoiceEnded]);
  function retry() {
    const audio = audioRef.current; if (!audio) return;
    setError(false); setBlocked(false); attempt.current = true;
    if (audio.error) audio.load();
    void audio.play().catch(() => setBlocked(true));
  }
  function skip() { audioRef.current?.pause(); attempt.current = true; finished.current = true; setEnded(true); setError(false); setBlocked(false); }
  return { ended, error, blocked, retry, skip };
}
