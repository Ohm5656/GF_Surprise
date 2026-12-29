"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { surprise } from "@/config/surprise";
import { assetUrl } from "@/lib/assets";
import { Fireworks } from "./fireworks";
import { Puzzle } from "./puzzle";
import { MemoryCollage } from "./memory-collage";

type Scene = "intro" | "opening" | "celebration" | "puzzle" | "collage" | "photo" | "letter";
const motionQuery = "(prefers-reduced-motion: reduce)";
const subscribeMotion = (callback: () => void) => {
  const media = window.matchMedia(motionQuery);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
};
const getReducedMotion = () => window.matchMedia(motionQuery).matches;

function Celebration({ onNext, running, reducedMotion }: { onNext: () => void; running: boolean; reducedMotion: boolean }) {
  const [ready, setReady] = useState(false);
  const elapsed = useRef(0);
  useEffect(() => {
    if (!running) return;
    let frame = 0, previous = 0;
    function tick(time: number) {
      if (previous && !document.hidden) elapsed.current += Math.min(time - previous, 50);
      previous = time;
      if (elapsed.current >= (reducedMotion ? 300 : surprise.timing.celebrationButtonMs)) setReady(true);
      else frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running, reducedMotion]);
  return <section className="celebration-scene text-center" aria-labelledby="new-year-heading">
    <h1 id="new-year-heading" className="new-year-title">{surprise.newYearTitle}</h1>
    <p className="new-year-number">{surprise.year}</p>
    <p className="anniversary-title" style={{ animationDelay: `${surprise.timing.anniversaryMs}ms` }}>{surprise.anniversaryTitle}</p>
    <div className={`celebration-action ${ready ? "is-ready" : ""}`}><button type="button" className="primary-button" disabled={!ready} onClick={onNext}>{surprise.celebration.button}</button></div>
  </section>;
}

export function TypedLetter({ reducedMotion, text, paused = false }: { reducedMotion: boolean; text: string; paused?: boolean }) {
  const graphemes = useMemo(() => typeof Intl.Segmenter === "function"
    ? Array.from(new Intl.Segmenter("th", { granularity: "grapheme" }).segment(text), (part) => part.segment)
    : Array.from(text), [text]);
  const [visible, setVisible] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const finished = reducedMotion || showAll || visible >= graphemes.length;

  useEffect(() => {
    if (finished || paused || graphemes.length === 0) return;
    let interval: ReturnType<typeof setInterval> | undefined;
    const start = setTimeout(() => {
      interval = setInterval(() => {
        if (!document.hidden) setVisible(count => Math.min(count + 1, graphemes.length));
      }, surprise.timing.typingGraphemeMs);
    }, surprise.timing.letterStartMs);
    return () => { clearTimeout(start); if (interval) clearInterval(interval); };
  }, [graphemes, finished, paused]);

  return <>
    <div className="letter-body" data-testid="letter-body" data-finished={finished}>
      <p className="sr-only">{text}</p>
      <p aria-hidden="true" className="whitespace-pre-wrap">{finished ? text : graphemes.slice(0, visible).join("")}{!finished && <span className="typing-cursor">|</span>}</p>
    </div>
    {surprise.letter.signature && <p className="letter-signature" style={{ opacity: finished ? 1 : 0 }}>{surprise.letter.signature}</p>}
    {!finished && <button type="button" className="show-all" onClick={() => setShowAll(true)}>แสดงข้อความทั้งหมด</button>}
  </>;
}

function MemoryFinale({ opened, reducedMotion, paused, onOpen, onReplay }: { opened: boolean; reducedMotion: boolean; paused: boolean; onOpen: () => void; onReplay: () => void }) {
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
        {opened && <TypedLetter text={surprise.letter.paragraphs.join("\n\n")} reducedMotion={reducedMotion} paused={paused} />}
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
  const [run, setRun] = useState(0);
  const reducedMotion = useSyncExternalStore(subscribeMotion, getReducedMotion, () => true);
  const motion = motionRequested && !reducedMotion;
  const mainRef = useRef<HTMLElement>(null);
  const toCelebration = useCallback(() => setScene("celebration"), []);
  const toPuzzle = useCallback(() => setScene("puzzle"), []);
  const toCollage = useCallback(() => setScene("collage"), []);
  const toLetter = useCallback(() => setScene("letter"), []);

  useEffect(() => {
    mainRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [scene]);

  return <div className={`experience scene-${scene}`} data-scene={scene} data-motion={motion} data-paused={!motionRequested}>
    <div className="night-sky" aria-hidden="true"><div className="skyline" /><img className="moon" src="/interaction/moon-glow.png" alt="" /></div>
    {(scene === "intro" || scene === "opening" || scene === "celebration") && <Fireworks key={run} mode={scene} running={motionRequested} reducedMotion={reducedMotion} onComplete={toCelebration} />}
    <main ref={mainRef} tabIndex={-1} className="main-stage">
      {scene === "intro" && <section className="intro-scene text-center scene-enter" aria-labelledby="intro-heading">
        <h1 id="intro-heading">{surprise.intro.title}</h1>
        {surprise.intro.personalNote && <p className="intro-note">{surprise.intro.personalNote}</p>}
        <button type="button" className="intro-button" onClick={() => setScene("opening")}><span>{surprise.intro.button}</span></button>
      </section>}
      {scene === "opening" && <p className="sr-only" role="status">ประกายดาวกำลังเปิดท้องฟ้า รอชมพลุปีใหม่</p>}
      {scene === "celebration" && <Celebration onNext={toPuzzle} running={motionRequested} reducedMotion={reducedMotion} />}
      {scene === "puzzle" && <Puzzle onComplete={toCollage} />}
      {scene === "collage" && <MemoryCollage onNext={toLetter} />}
      {(scene === "photo" || scene === "letter") && <MemoryFinale opened={scene === "letter"} reducedMotion={reducedMotion} paused={!motionRequested} onOpen={toLetter} onReplay={() => { setRun(value => value + 1); setMotionRequested(true); setScene("intro"); }} />}
    </main>
    {scene !== "intro" && <button type="button" className="motion-button" aria-label={motionRequested ? "หยุดแอนิเมชัน" : "เล่นแอนิเมชัน"} aria-pressed={motionRequested} onClick={() => setMotionRequested((value) => !value)}>{motionRequested ? "Ⅱ" : "▷"}</button>}
  </div>;
}
