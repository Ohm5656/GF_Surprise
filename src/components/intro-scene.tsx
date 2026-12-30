"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { surprise } from "@/config/surprise";
import config from "@/config/motion/letter-memory-finale.json";
import type { ExperienceAudio } from "@/lib/experience-audio";
import type { ClockFrame } from "@/lib/scene-clock";
import { HandwrittenText } from "./handwritten-text";

export function IntroScene({ audio, frame, reducedMotion, onOpen }: { audio: ExperienceAudio; frame: ClockFrame; reducedMotion: boolean; onOpen: () => void }) {
  const ready = useSyncExternalStore(audio.subscribe, audio.getTypingReady, () => false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [opening, setOpening] = useState(false);
  // Adjust once when audio becomes usable; elapsed stays frozen with SceneClock.
  if (ready && startedAt === null) setStartedAt(frame.elapsed);
  const progress = startedAt === null ? 1 : (frame.elapsed - startedAt - config.intro.writingDelayMs) / config.intro.writingDurationMs;
  const complete = reducedMotion || (startedAt !== null && progress >= 1);

  useEffect(() => { if (opening && complete) onOpen(); }, [opening, complete, onOpen]);
  useEffect(() => {
    if (!opening || startedAt !== null || frame.paused) return;
    // Failed/unsupported audio must not prevent opening the surprise.
    const fallback = setTimeout(onOpen, audio.isTypingLoading() ? 6000 : 1500);
    return () => clearTimeout(fallback);
  }, [audio, opening, startedAt, frame.paused, onOpen]);

  return <section className="intro-scene text-center scene-enter" aria-labelledby="intro-heading">
    <h1 id="intro-heading" lang="en"><HandwrittenText text={surprise.intro.title} progress={progress} reducedMotion={reducedMotion || startedAt === null} /></h1>
    <div className="intro-gold-line" aria-hidden="true"><span>✧</span></div>
    {surprise.intro.personalNote && <p className="intro-note">{surprise.intro.personalNote}</p>}
    <button className="intro-button" disabled={opening} aria-busy={opening} onClick={() => {
      audio.unlock();
      if (complete) onOpen(); else setOpening(true);
    }}><span aria-hidden="true">✧</span><span>{surprise.intro.button}</span></button>
  </section>;
}
