"use client";

import { useMemo } from "react";
import { useTypingSound } from "@/lib/use-experience-audio";

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Reveal each complete grapheme with the shared scene clock, including Thai marks. */
export function HandwrittenText({ text, progress, reducedMotion }: { text: string; progress: number; reducedMotion: boolean }) {
  const letters = useMemo(() => Array.from(new Intl.Segmenter("th", { granularity: "grapheme" }).segment(text), part => part.segment), [text]);
  const position = (reducedMotion ? 1 : clamp(progress)) * letters.length;
  useTypingSound(letters, Math.min(letters.length, Math.ceil(position)), !reducedMotion);

  return <span className="handwritten-text" data-write-progress={(reducedMotion ? 1 : clamp(progress)).toFixed(3)} data-written-count={Math.floor(position)}>
    <span className="sr-only">{text}</span>
    <span aria-hidden="true">{letters.map((letter, index) => {
      const ink = clamp(position - index);
      return <span key={index} className="handwritten-letter" data-ink={ink.toFixed(3)} style={{ visibility: ink > 0 ? "visible" : "hidden", clipPath: ink === 1 ? "none" : `inset(-.35em ${(1 - ink) * 100}% -.35em -.12em)` }}>{letter}</span>;
    })}</span>
  </span>;
}
