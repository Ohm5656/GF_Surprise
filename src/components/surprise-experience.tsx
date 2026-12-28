"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { surprise } from "@/config/surprise";
import { assetUrl } from "@/lib/assets";
import { Fireworks } from "./fireworks";
import { Puzzle } from "./puzzle";

type Scene = "intro" | "countdown" | "celebration" | "puzzle" | "photo" | "letter";
const motionQuery = "(prefers-reduced-motion: reduce)";
const subscribeMotion = (callback: () => void) => {
  const media = window.matchMedia(motionQuery);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
};
const getReducedMotion = () => window.matchMedia(motionQuery).matches;

function Countdown({ onComplete }: { onComplete: () => void }) {
  const [number, setNumber] = useState(3);
  useEffect(() => {
    const timers = [
      setTimeout(() => setNumber(2), surprise.timing.countdownStepMs),
      setTimeout(() => setNumber(1), surprise.timing.countdownStepMs * 2),
      setTimeout(onComplete, surprise.timing.countdownStepMs * 3),
    ];
    return () => timers.forEach(clearTimeout);
  }, [onComplete]);
  return <section className="countdown-scene" aria-label="นับถอยหลัง"><div className="countdown-orbit"><span className="countdown-ring" aria-hidden="true" /><span key={number} className="countdown-number" role="status" aria-live="assertive">{number}</span></div></section>;
}

function Celebration({ onNext }: { onNext: () => void }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), surprise.timing.celebrationButtonMs);
    return () => clearTimeout(timer);
  }, []);
  return <section className="celebration-scene text-center" aria-labelledby="new-year-heading">
    <h1 id="new-year-heading" className="new-year-title">{surprise.newYearTitle}</h1>
    <p className="new-year-number">{surprise.year}</p>
    <p className="anniversary-title" style={{ animationDelay: `${surprise.timing.anniversaryMs}ms` }}>{surprise.anniversaryTitle}</p>
    <div className={`celebration-action ${ready ? "is-ready" : ""}`}><button type="button" className="primary-button" disabled={!ready} onClick={onNext}>{surprise.celebration.button}</button></div>
  </section>;
}

export function TypedLetter({ reducedMotion, text }: { reducedMotion: boolean; text: string }) {
  const graphemes = useMemo(() => typeof Intl.Segmenter === "function"
    ? Array.from(new Intl.Segmenter("th", { granularity: "grapheme" }).segment(text), (part) => part.segment)
    : Array.from(text), [text]);
  const [visible, setVisible] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const finished = reducedMotion || showAll || visible >= graphemes.length;

  useEffect(() => {
    if (reducedMotion || showAll || graphemes.length === 0) return;
    let interval: ReturnType<typeof setInterval> | undefined;
    const start = setTimeout(() => {
      let count = 0;
      interval = setInterval(() => {
        setVisible(++count);
        if (count >= graphemes.length) clearInterval(interval);
      }, surprise.timing.typingGraphemeMs);
    }, surprise.timing.letterStartMs);
    return () => { clearTimeout(start); if (interval) clearInterval(interval); };
  }, [graphemes, reducedMotion, showAll]);

  return <>
    <div className="letter-body" data-testid="letter-body" data-finished={finished}>
      <p className="sr-only">{text}</p>
      <p aria-hidden="true" className="whitespace-pre-wrap">{finished ? text : graphemes.slice(0, visible).join("")}{!finished && <span className="typing-cursor">|</span>}</p>
    </div>
    {surprise.letter.signature && <p className="letter-signature" style={{ opacity: finished ? 1 : 0 }}>{surprise.letter.signature}</p>}
    {!finished && <button type="button" className="show-all" onClick={() => setShowAll(true)}>แสดงข้อความทั้งหมด</button>}
  </>;
}

function MemoryFinale({ opened, reducedMotion, onOpen, onReplay }: { opened: boolean; reducedMotion: boolean; onOpen: () => void; onReplay: () => void }) {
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
        {opened && <TypedLetter text={surprise.letter.paragraphs.join("\n\n")} reducedMotion={reducedMotion} />}
      </div>
    </article>
    {!opened && <button className="text-button photo-next" type="button" onClick={onOpen}>เปิดจดหมาย</button>}
    {opened && <div className="finale-actions">
      {surprise.extraPhotos.length > 0 && <div className="extra-photos">{surprise.extraPhotos.map((photo) => <figure key={photo.src}><img src={photo.src} alt={photo.alt} loading="lazy" /><figcaption>{photo.caption}</figcaption></figure>)}</div>}
      <button type="button" className="text-button replay-button" onClick={onReplay}>ดูเซอร์ไพรส์อีกครั้ง</button>
    </div>}
  </section>;
}

export function SurpriseExperience() {
  const [scene, setScene] = useState<Scene>("intro");
  const [motionRequested, setMotionRequested] = useState(true);
  const reducedMotion = useSyncExternalStore(subscribeMotion, getReducedMotion, () => true);
  const motion = motionRequested && !reducedMotion;
  const mainRef = useRef<HTMLElement>(null);
  const toCelebration = useCallback(() => setScene("celebration"), []);
  const toPuzzle = useCallback(() => setScene("puzzle"), []);
  const toPhoto = useCallback(() => setScene("photo"), []);
  const toLetter = useCallback(() => setScene("letter"), []);

  useEffect(() => {
    mainRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [scene]);

  return <div className={`experience scene-${scene}`} data-scene={scene} data-motion={motion}>
    <div className="night-sky" aria-hidden="true" />
    <Fireworks active={scene !== "intro" && scene !== "countdown"} motion={motion} />
    <main ref={mainRef} tabIndex={-1} className="main-stage">
      {scene === "intro" && <section className="intro-scene text-center scene-enter" aria-labelledby="intro-heading">
        <h1 id="intro-heading">{surprise.intro.title}</h1>
        {surprise.intro.personalNote && <p className="intro-note">{surprise.intro.personalNote}</p>}
        <button type="button" className="intro-button" onClick={() => setScene("countdown")}>{surprise.intro.button}</button>
      </section>}
      {scene === "countdown" && <Countdown onComplete={toCelebration} />}
      {scene === "celebration" && <Celebration onNext={toPuzzle} />}
      {scene === "puzzle" && <Puzzle onComplete={toPhoto} />}
      {(scene === "photo" || scene === "letter") && <MemoryFinale opened={scene === "letter"} reducedMotion={!motion} onOpen={toLetter} onReplay={() => setScene("intro")} />}
    </main>
    {scene !== "intro" && <button type="button" className="motion-button" aria-label={motion ? "หยุดแอนิเมชัน" : "เล่นแอนิเมชัน"} aria-pressed={motion} disabled={reducedMotion} onClick={() => setMotionRequested((value) => !value)}>{motion ? "Ⅱ" : "▷"}</button>}
  </div>;
}
