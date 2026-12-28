"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { surprise } from "@/config/surprise";
import { assetUrl } from "@/lib/assets";
import { Fireworks } from "./fireworks";
import { Puzzle } from "./puzzle";

type Scene = "intro" | "countdown" | "celebration" | "puzzle" | "photo" | "letter";
const steps = ["เริ่มต้น", "ปีใหม่", "จิ๊กซอ", "ภาพที่ซ่อนอยู่", "จดหมาย"];
const sceneStep: Record<Scene, number> = { intro: 0, countdown: 0, celebration: 1, puzzle: 2, photo: 3, letter: 4 };
const motionQuery = "(prefers-reduced-motion: reduce)";
const subscribeMotion = (callback: () => void) => {
  const media = window.matchMedia(motionQuery);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
};
const getReducedMotion = () => window.matchMedia(motionQuery).matches;

function Star({ className = "" }: { className?: string }) {
  return <svg className={className} viewBox="0 0 40 40" fill="none" aria-hidden="true"><path d="M20 1L24.5 15.5L39 20L24.5 24.5L20 39L15.5 24.5L1 20L15.5 15.5Z" fill="currentColor" /><circle cx="20" cy="20" r="3" fill="#fffdf6" /></svg>;
}

function Arrow() {
  return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12H20M14 6L20 12L14 18" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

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
  return (
    <section className="countdown-scene scene-enter text-center" aria-label="นับถอยหลัง">
      <p className="eyebrow">THE NEXT CHAPTER BEGINS IN</p>
      <div className="countdown-orbit">
        <img src={assetUrl("decor/countdown-ring.svg")} alt="" className="countdown-ring" />
        <span key={number} className="countdown-number" role="status" aria-live="assertive" aria-atomic="true">{number}</span>
      </div>
      <p className="scene-description">อีกนิดเดียว…</p>
    </section>
  );
}

function Celebration({ onNext }: { onNext: () => void }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), surprise.timing.celebrationButtonMs);
    return () => clearTimeout(timer);
  }, []);
  return (
    <section className="celebration-scene scene-enter text-center" aria-labelledby="new-year-heading">
      <p className="eyebrow celebration-eyebrow">HELLO, A BRAND NEW YEAR</p>
      <h1 id="new-year-heading" className="new-year-title">{surprise.celebration.title}</h1>
      <p className="new-year-number">{surprise.year}</p>
      <div className="year-divider"><span /><Star /><span /></div>
      <p className="scene-description mt-6">{surprise.celebration.subtitle}</p>
      <div className={`celebration-action ${ready ? "is-ready" : ""}`}>
        <button type="button" className="primary-button mt-8" onClick={onNext} disabled={!ready}>{surprise.celebration.button}<Arrow /></button>
      </div>
    </section>
  );
}

function Polaroid({ small = false }: { small?: boolean }) {
  return (
    <figure className={`polaroid ${small ? "polaroid-small" : ""}`}>
      <div className="polaroid-photo"><img src={surprise.photo.src} alt={surprise.photo.alt} /></div>
      <img src={assetUrl("decor/polaroid-frame.svg")} className="polaroid-frame" alt="" />
      <figcaption>{surprise.photo.caption || <span className="polaroid-caption-star" aria-hidden="true">✧</span>}</figcaption>
    </figure>
  );
}

function PhotoReveal({ onNext }: { onNext: () => void }) {
  useEffect(() => {
    if (surprise.timing.photoToLetterMs <= 0) return;
    const timer = setTimeout(onNext, surprise.timing.photoToLetterMs);
    return () => clearTimeout(timer);
  }, [onNext]);
  return (
    <section className="photo-scene text-center" aria-label="เผยรูปในกรอบโพลารอยด์">
      <p className="eyebrow mb-7 scene-enter">THE PICTURE IS COMPLETE</p>
      <div className="photo-reveal"><Polaroid /></div>
      <button type="button" className="text-button photo-next mt-8" onClick={onNext}>{surprise.photo.button}<Arrow /></button>
    </section>
  );
}

function Letter({ reducedMotion, onReplay }: { reducedMotion: boolean; onReplay: () => void }) {
  const text = surprise.letter.paragraphs.join("\n\n");
  const graphemes = useMemo(() => Array.from(new Intl.Segmenter("th", { granularity: "grapheme" }).segment(text), (part) => part.segment), [text]);
  const [visible, setVisible] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const finished = reducedMotion || showAll || visible >= graphemes.length;

  useEffect(() => {
    if (reducedMotion || showAll || graphemes.length === 0) return;
    let interval: ReturnType<typeof setInterval> | undefined;
    const start = setTimeout(() => {
      let count = 0;
      interval = setInterval(() => {
        count++;
        setVisible(count);
        if (count >= graphemes.length) clearInterval(interval);
      }, surprise.timing.typingGraphemeMs);
    }, surprise.timing.letterStartMs);
    return () => { clearTimeout(start); if (interval) clearInterval(interval); };
  }, [graphemes, reducedMotion, showAll]);

  return (
    <section className="letter-scene scene-enter" aria-labelledby="letter-heading">
      <div className="letter-stack">
        <div className="letter-photo"><Polaroid small /></div>
        <article className="letter-card">
          <svg className="letter-background" viewBox="0 0 800 580" preserveAspectRatio="none" aria-hidden="true">
            <image href={assetUrl("decor/letter-card.svg")} width="800" height="580" />
          </svg>
          <div className="letter-content">
            <p className="letter-eyebrow">A NOTE FOR THE NEW YEAR</p>
            <h1 id="letter-heading">{surprise.letter.title}</h1>
            {surprise.letter.recipient && <p className="letter-recipient">{surprise.letter.recipient}</p>}
            <div className="letter-body" data-testid="letter-body">
              <p className="sr-only">{text}</p>
              <p aria-hidden="true" className="whitespace-pre-wrap">{finished ? text : graphemes.slice(0, visible).join("")}{!finished && <span className="typing-cursor">|</span>}</p>
              {!text && <div className="blank-letter-lines" aria-label="พื้นที่สำหรับข้อความของคุณ"><span /><span /><span /><span /></div>}
            </div>
            {surprise.letter.signature && <p className={`letter-signature ${finished ? "is-visible" : ""}`}>{surprise.letter.signature}</p>}
            <div className="letter-bottom"><span>✧</span><span>{surprise.year}</span><span>✧</span></div>
          </div>
        </article>
      </div>
      {!finished && <button type="button" className="text-button reveal-all" onClick={() => setShowAll(true)}>แสดงข้อความทั้งหมด</button>}
      {surprise.extraPhotos.length > 0 && <div className="extra-photos">{surprise.extraPhotos.map((photo) => <figure key={photo.src}><img src={photo.src} alt={photo.alt} loading="lazy" /><figcaption>{photo.caption}</figcaption></figure>)}</div>}
      <button type="button" className="text-button replay-button" onClick={onReplay}>↺ ดูเซอร์ไพรส์อีกครั้ง</button>
    </section>
  );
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
  const replay = useCallback(() => setScene("intro"), []);
  const currentStep = sceneStep[scene];

  useEffect(() => {
    mainRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [scene]);

  return (
    <div className={`experience scene-${scene}`} data-scene={scene} data-motion={motion}>
      <div className="night-sky" aria-hidden="true">
        <div className="sky-glow" />
        {Array.from({ length: 34 }, (_, i) => <i key={i} className="sky-star" style={{ left: `${(i * 37 + 13) % 100}%`, top: `${(i * 23 + 9) % 97}%`, animationDelay: `${(i % 7) * -0.7}s`, width: i % 5 === 0 ? 3 : 2, height: i % 5 === 0 ? 3 : 2 }} />)}
      </div>
      <Fireworks active={scene !== "intro" && scene !== "countdown"} motion={motion} />
      <header className="site-header flex items-center justify-between">
        <div className="brand flex items-center gap-3"><Star /><span>NEW YEAR <span className="brand-year">/ {surprise.year}</span></span></div>
        <button type="button" className="motion-button flex items-center gap-2" onClick={() => setMotionRequested((value) => !value)}
          aria-label={motion ? "หยุดแอนิเมชัน" : "เล่นแอนิเมชัน"} aria-pressed={motion} disabled={reducedMotion}
          title={reducedMotion ? "ลดการเคลื่อนไหวตามการตั้งค่าอุปกรณ์" : undefined}>
          {motion ? <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M7 5V15M13 5V15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg> : <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M7 4L15 10L7 16V4Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /></svg>}
          <span>{motion ? "หยุดแอนิเมชัน" : "ลดการเคลื่อนไหว"}</span>
        </button>
      </header>

      <main ref={mainRef} tabIndex={-1} className="main-stage" aria-label={steps[currentStep]}>
        {scene === "intro" && (
          <section className="intro-scene scene-enter text-center" aria-labelledby="intro-heading">
            <div className="intro-ornament" aria-hidden="true"><span className="ornament-circle circle-one" /><span className="ornament-circle circle-two" /><Star className="ornament-star" /><img src={assetUrl("decor/sparkle.svg")} alt="" className="ornament-sparkle" /></div>
            <p className="eyebrow">{surprise.intro.eyebrow}</p>
            <h1 id="intro-heading" className="intro-title">{surprise.intro.title}</h1>
            <p className="scene-description mt-4">{surprise.intro.subtitle}</p>
            {surprise.intro.personalNote && <p className="intro-note">{surprise.intro.personalNote}</p>}
            <button type="button" className="primary-button mt-9" onClick={() => setScene("countdown")}>{surprise.intro.button}<Arrow /></button>
            <p className="intro-date">31 DECEMBER <span>✧</span> 01 JANUARY</p>
          </section>
        )}
        {scene === "countdown" && <Countdown onComplete={toCelebration} />}
        {scene === "celebration" && <Celebration onNext={toPuzzle} />}
        {scene === "puzzle" && <Puzzle onComplete={toPhoto} />}
        {scene === "photo" && <PhotoReveal onNext={toLetter} />}
        {scene === "letter" && <Letter reducedMotion={!motion} onReplay={replay} />}
      </main>

      <footer className="site-footer flex items-center justify-between">
        <span className="footer-caption">A NEW CHAPTER <span>✧</span></span>
        <ol className="step-indicator flex items-center" aria-label="ลำดับเซอร์ไพรส์">
          {steps.map((step, i) => <li key={step} aria-current={i === currentStep ? "step" : undefined} className={i === currentStep ? "is-current" : i < currentStep ? "is-done" : ""}><span className="sr-only">{step}</span><span className="step-dot" /></li>)}
        </ol>
        <span className="footer-page">{String(currentStep + 1).padStart(2, "0")} <span>/ 05</span></span>
      </footer>
      <div className="sr-only" role="status" aria-live="polite">{scene === "countdown" ? "กำลังเปิดเซอร์ไพรส์" : steps[currentStep]}</div>
    </div>
  );
}
