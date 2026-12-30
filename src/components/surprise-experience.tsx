"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { surprise } from "@/config/surprise";
import { assetUrl } from "@/lib/assets";
import { Fireworks } from "./fireworks";
import { Puzzle } from "./puzzle";
import { MemoryCollage } from "./memory-collage";
import { SceneClock, durations } from "@/lib/scene-clock";
import memories from "@/config/memory-manifest.json";
import { RomanceFinale } from "./romance-finale";
import { HandwrittenText } from "./handwritten-text";
import romance from "@/config/motion/letter-memory-finale.json";
import { useLetterVoice } from "@/lib/use-letter-voice";
import type { ClockFrame } from "@/lib/scene-clock";
import { ExperienceAudioContext, useExperienceAudio, useTypingSound } from "@/lib/use-experience-audio";

const motionQuery = "(prefers-reduced-motion: reduce)";
const subscribeMotion = (callback: () => void) => {
  const media = window.matchMedia(motionQuery);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
};
const getReducedMotion = () => window.matchMedia(motionQuery).matches;

function Celebration({ onNext, ready }: { onNext: () => void; ready: boolean }) {
  return <section className="celebration-scene text-center" aria-labelledby="new-year-heading">
    <h1 id="new-year-heading" className="new-year-title">{surprise.newYearTitle}</h1>
    <p className="new-year-number">{surprise.year}</p>
    <p className="anniversary-title">{surprise.anniversaryTitle}</p>
    <div className={`celebration-action ${ready ? "is-ready" : ""}`}><button className="primary-button" disabled={!ready} onClick={onNext}>{surprise.celebration.button}</button></div>
  </section>;
}

export function TypedLetter({ reducedMotion, text, paused = false, elapsed, onComplete }: { reducedMotion: boolean; text: string; paused?: boolean; elapsed?: number; onComplete?: () => void }) {
  const graphemes = useMemo(() => typeof Intl.Segmenter === "function"
    ? Array.from(new Intl.Segmenter("th", { granularity: "grapheme" }).segment(text), (part) => part.segment)
    : Array.from(text), [text]);
  const [visible, setVisible] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const count = elapsed === undefined ? visible : Math.max(0, Math.floor((elapsed - surprise.timing.letterStartMs) / surprise.timing.typingGraphemeMs));
  const finished = reducedMotion || showAll || count >= graphemes.length;
  useTypingSound(graphemes, Math.min(count, graphemes.length), !reducedMotion && !showAll && !paused);
  useEffect(() => { if (finished) onComplete?.(); }, [finished, onComplete]);

  useEffect(() => {
    if (elapsed !== undefined || finished || paused || graphemes.length === 0) return;
    let interval: ReturnType<typeof setInterval> | undefined;
    const start = setTimeout(() => {
      interval = setInterval(() => {
        if (!document.hidden) setVisible(count => Math.min(count + 1, graphemes.length));
      }, surprise.timing.typingGraphemeMs);
    }, surprise.timing.letterStartMs);
    return () => { clearTimeout(start); if (interval) clearInterval(interval); };
  }, [graphemes, finished, paused, elapsed]);

  return <>
    <div className="letter-body" data-testid="letter-body" data-finished={finished} data-visible-count={finished ? graphemes.length : count}>
      <p className="sr-only">{text}</p>
      <p aria-hidden="true" className="whitespace-pre-wrap">{finished ? text : graphemes.slice(0, count).join("")}{!finished && <span className="typing-cursor">|</span>}</p>
    </div>
    {surprise.letter.signature && <p className="letter-signature" style={{ opacity: finished ? 1 : 0 }}>{surprise.letter.signature}</p>}
    {!finished && <button type="button" className="show-all" onClick={() => setShowAll(true)}>แสดงข้อความทั้งหมด</button>}
  </>;
}

function MemoryFinale({ opened, reducedMotion, paused, elapsed, onOpen, onTypingComplete }: { opened: boolean; reducedMotion: boolean; paused: boolean; elapsed: number; onOpen: () => void; onTypingComplete: () => void }) {
  useEffect(() => {
    if (opened || surprise.timing.photoToLetterMs <= 0) return;
    const timer = setTimeout(onOpen, surprise.timing.photoToLetterMs);
    return () => clearTimeout(timer);
  }, [opened, onOpen]);
  return <section className={`memory-finale ${opened ? "is-open" : ""}`} aria-label={opened ? "จดหมายปีใหม่" : "เผยรูปในกรอบโพลารอยด์"} style={{ "--photo-transition": `${surprise.timing.photoTransitionMs}ms` } as React.CSSProperties}>
    {/* This same figure remains mounted as it shrinks and moves above the paper. */}
    <figure className="memory-photo" data-testid="memory-photo">
      <div className="polaroid-photo"><img src={surprise.photo.src} alt={surprise.photo.alt} /></div>
      <img className="polaroid-frame" src={assetUrl("decor/polaroid-landscape.svg")} alt="" />
      {surprise.photo.caption && <figcaption>{surprise.photo.caption}</figcaption>}
    </figure>
    <article className="memory-card" aria-hidden={!opened} inert={!opened}>
      <svg className="letter-background" viewBox="0 0 800 560" preserveAspectRatio="none" aria-hidden="true"><image href={assetUrl("decor/letter-paper-simple.svg")} width="800" height="560" /></svg>
      <div className="letter-content">
        <h1 id="letter-heading"><span aria-hidden="true">✧ · </span>{surprise.letter.title}<span aria-hidden="true"> · ♡</span></h1>
        {surprise.letter.recipient && <p className="letter-recipient">{surprise.letter.recipient}</p>}
        {opened && <TypedLetter text={surprise.letter.paragraphs.join("\n\n")} reducedMotion={reducedMotion} paused={paused} elapsed={elapsed} onComplete={onTypingComplete} />}
      </div>
    </article>
    {!opened && <button className="text-button photo-next" type="button" onClick={onOpen}>เปิดจดหมาย</button>}
    {opened && surprise.extraPhotos.length > 0 && <div className="finale-actions">
      <div className="extra-photos">{surprise.extraPhotos.map((photo) => <figure key={photo.src}><img src={photo.src} alt={photo.alt} loading="lazy" /><figcaption>{photo.caption}</figcaption></figure>)}</div>
    </div>}
  </section>;
}

export function LetterSequence({ clock, frame, reducedMotion }: { clock: SceneClock; frame: ClockFrame; reducedMotion: boolean }) {
  const [typingDone, setTypingDone] = useState(false);
  const onTypingComplete = useCallback(() => setTypingDone(true), []);
  const voice = useLetterVoice(clock, surprise.letter.voiceSrc, surprise.letter.voiceStartOffsetMs);
  useEffect(() => {
    if (frame.scene === "letter" && frame.elapsed >= 850 && typingDone && voice.ended && !frame.paused) clock.go("book-complete-hold");
  }, [clock, frame, typingDone, voice.ended]);
  return <>
    <MemoryFinale opened reducedMotion={reducedMotion} paused={frame.paused} elapsed={frame.scene === "book-complete-hold" ? Number.MAX_SAFE_INTEGER : frame.elapsed} onOpen={() => clock.go("letter")} onTypingComplete={onTypingComplete} />
    {(voice.error || voice.blocked) && <div className="voice-controls" role="status"><p>{voice.error ? "โหลดเสียงไม่สำเร็จ" : "แตะเพื่อเล่นเสียง"}</p><button className="text-button" onClick={voice.retry}>เล่นเสียงอีกครั้ง</button><button className="text-button" onClick={voice.skip}>อ่านต่อโดยไม่ใช้เสียง</button></div>}
  </>;
}

export function SurpriseExperience() {
  const [clock] = useState(() => new SceneClock());
  const { audio, muted, unlocked, unavailable } = useExperienceAudio(clock);
  const frame = useSyncExternalStore(clock.subscribe, clock.getSnapshot, clock.getSnapshot);
  const { scene, paused, elapsed } = frame;
  const reducedMotion = useSyncExternalStore(subscribeMotion, getReducedMotion, () => false);
  const [failedAssets, setFailedAssets] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => clock.start(), [clock]);
  useEffect(() => {
    let live = true;
    const images: HTMLImageElement[] = [];
    const pending = new Set(memories.cards.map(card => card.src));
    const failed = new Set<string>();
    const finish = () => { if (live && pending.size === 0) { setFailedAssets([...failed]); setLoading(false); clock.setAssetsReady(true); } };
    memories.cards.forEach(card => {
      const image = new Image(); images.push(image);
      image.onload = () => { pending.delete(card.src); finish(); };
      image.onerror = () => { failed.add(card.src); pending.delete(card.src); finish(); };
      image.src = card.src;
    });
    const timeout = setTimeout(() => { pending.forEach(src => failed.add(src)); pending.clear(); finish(); }, 8000);
    return () => { live = false; clearTimeout(timeout); images.forEach(image => { image.onload = null; image.onerror = null; }); };
  }, [clock]);
  useEffect(() => {
    if (["intro", "greeting", "puzzle", "memory-entrance", "memory-cta", "letter", "monthly-memory", "finale-hold"].includes(scene)) {
      mainRef.current?.focus({ preventScroll: true }); window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [scene]);
  const memory = scene.startsWith("memory-") || scene === "letter-transition";
  const complete = scene === "puzzle-complete";
  const goWithSound = (next: Parameters<SceneClock["go"]>[0]) => { clock.go(next); audio.play("ui-open"); };
  return <ExperienceAudioContext.Provider value={audio}><div className={`experience scene-${scene}`} data-scene={scene} data-elapsed={Math.round(elapsed)} data-motion={!reducedMotion} data-paused={paused}
    onPointerDownCapture={event => { if (!(event.target as Element).closest(".sound-button")) audio.unlock(); }}
    onKeyDownCapture={event => { if ((event.key === "Enter" || event.key === " ") && !(event.target as Element).closest(".sound-button")) audio.unlock(); }}>
    <div className="night-sky" aria-hidden="true"><div className="skyline" /><img className="moon" src="/interaction/moon-glow.png" alt="" /></div>
    <Fireworks clock={clock} reducedMotion={reducedMotion} />
    <main ref={mainRef} tabIndex={-1} className="main-stage">
      {scene === "intro" && <section className="intro-scene text-center scene-enter" aria-labelledby="intro-heading">
        <h1 id="intro-heading" lang="en"><HandwrittenText text={surprise.intro.title} progress={(elapsed - romance.intro.writingDelayMs) / romance.intro.writingDurationMs} reducedMotion={reducedMotion} /></h1>
        <div className="intro-gold-line" aria-hidden="true"><span>✧</span></div>
        {surprise.intro.personalNote && <p className="intro-note">{surprise.intro.personalNote}</p>}
        <button className="intro-button" onClick={() => goWithSound("spark")}><span aria-hidden="true">✧</span><span>{surprise.intro.button}</span></button>
      </section>}
      {(scene === "spark" || scene === "fireworks") && <p className="sr-only" role="status">ประกายดาวและพลุปีใหม่</p>}
      {scene === "greeting" && <Celebration ready={elapsed >= durations.greeting} onNext={() => goWithSound("puzzle")} />}
      {(scene === "puzzle" || complete) && <Puzzle completeElapsed={complete ? elapsed : null} onRestart={() => clock.go("puzzle")} onComplete={() => clock.go("puzzle-complete")} />}
      {memory && <MemoryCollage frame={frame} reducedMotion={reducedMotion} failedAssets={failedAssets} loading={loading} onNext={() => goWithSound("letter-transition")} />}
      {(scene === "letter" || scene === "book-complete-hold") && <LetterSequence clock={clock} frame={frame} reducedMotion={reducedMotion} />}
      {(scene === "monthly-memory" || scene.startsWith("finale-")) && <RomanceFinale frame={frame} reducedMotion={reducedMotion} onReplay={clock.reset} />}
    </main>
    <button className="sound-button" disabled={unavailable} aria-pressed={unlocked && !muted} onClick={() => {
      if (!unlocked) { audio.unlock(); if (scene === "intro") clock.go("intro"); }
      else audio.toggleMute();
    }}><span aria-hidden="true">{muted || !unlocked ? "♪" : "♫"}</span>{unavailable ? "เสียงใช้งานไม่ได้" : !unlocked ? "แตะเปิดเสียง" : muted ? "เปิดเสียง" : "ปิดเสียง"}</button>
    {scene !== "intro" && <button className="motion-button" aria-label={paused ? "เล่นแอนิเมชัน" : "หยุดแอนิเมชัน"} aria-pressed={!paused} onClick={clock.pause}>{paused ? "▷" : "Ⅱ"}</button>}
  </div></ExperienceAudioContext.Provider>;
}
