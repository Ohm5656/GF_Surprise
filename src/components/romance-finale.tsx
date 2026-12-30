"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import config from "@/config/motion/letter-memory-finale.json";
import manifest from "@/config/memory-manifest.json";
import { type ClockFrame } from "@/lib/scene-clock";
import { HandwrittenText } from "./handwritten-text";
import { useAudioEffects } from "@/lib/use-experience-audio";

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const heartPath = "M500 785C440 730 152 510 149 314C148 180 280 118 392 187C448 220 480 267 500 307C520 267 552 220 608 187C720 118 852 180 851 314C848 510 560 730 500 785Z";
const monthLength = (month: typeof config.monthlyMontage.months[number]) => month.entranceMs + month.dwellMs + month.transitionMs;
const tilts = [-7, 4, -3, 7, 5, -5, 6, -4, -6, 3, -4, 6];

export function RomanceFinale({ frame, reducedMotion, onReplay }: { frame: ClockFrame; reducedMotion: boolean; onReplay: () => void }) {
  const audio = useAudioEffects();
  const inserted = useRef(new Set<number>());
  const [errors, setErrors] = useState<string[]>([]);
  const { scene, elapsed, total } = frame;
  const monthly = scene === "monthly-memory", darkening = scene === "finale-darken";
  let index = 0, local = Math.max(0, elapsed - config.entry.transitionToMonthOneMs);
  if (monthly) {
    while (index < 11 && local >= monthLength(config.monthlyMontage.months[index])) local -= monthLength(config.monthlyMontage.months[index++]);
  } else { index = 11; local = monthLength(config.monthlyMontage.months[11]); }
  const month = config.monthlyMontage.months[index];
  const dark = darkening ? clamp(elapsed / config.ending.darkenMs) : monthly ? 0 : 1;
  const heart = scene === "finale-heart" ? clamp(elapsed / config.ending.heartDrawMs) : scene === "finale-hold" ? 1 : 0;
  const text = scene === "finale-heart" ? clamp((elapsed - config.ending.heartDrawMs - config.ending.textStartAfterHeartMs) / config.ending.textRevealMs) : scene === "finale-hold" ? 1 : 0;
  const bookProgress = clamp(elapsed / config.entry.transitionToMonthOneMs);
  const insertion = config.monthlyMontage.insertion;
  const seatedAt = insertion.slideDelayMs + insertion.slideMs;
  const shutterAt = seatedAt - insertion.cameraLeadMs;
  useEffect(() => {
    if (!monthly || reducedMotion || frame.paused || elapsed < config.entry.transitionToMonthOneMs || local < shutterAt || inserted.current.has(month.month)) return;
    inserted.current.add(month.month);
    if (local - shutterAt <= 120) audio?.play("memory-insert");
  }, [audio, monthly, reducedMotion, frame.paused, elapsed, local, shutterAt, month.month]);

  function renderMonth(which: number) {
    const item = config.monthlyMontage.months[which];
    const previous = which < index || !monthly;
    const p = previous ? 1 : clamp(local / item.entranceMs);
    const frameEase = previous || reducedMotion ? 1 : 1 - (1 - clamp(local / insertion.frameMs)) ** 3;
    const printing = previous || reducedMotion ? 1 : clamp((local - insertion.slideDelayMs) / insertion.slideMs);
    const printed = 1 - (1 - printing) ** 3;
    const seatPress = previous || reducedMotion ? 0 : Math.sin(clamp((local - seatedAt) / 90) * Math.PI) * .012;
    const flash = previous || reducedMotion || local < seatedAt ? 0 : Math.max(0, 1 - (local - seatedAt) / insertion.flashMs) * .28;
    const pin = previous ? 1 : clamp((local - item.entranceMs - item.dwellMs) / item.transitionMs);
    const travel = pin * pin * (3 - 2 * pin);
    const pinned = pin === 1;
    const state = pinned ? "pinned" : pin > 0 ? "pinning" : reducedMotion ? "showing" : p < 1 ? local < insertion.slideDelayMs ? "entering" : "inserting" : "showing";
    // One mounted card travels from the foreground to its permanent board slot.
    // All movement follows SceneClock, so pause/hidden-tab handling freezes the tape too.
    const placement = reducedMotion ? (pinned ? 1 : 0) : travel;
    const press = Math.sin(clamp((pin - .8) / .2) * Math.PI) * .045;
    return <div key={item.month} className="monthly-group" data-month={item.month} data-current={which === index && monthly} data-state={state} data-transition={item.transitionStyle}
      style={{ "--column": which % 4, "--row": Math.floor(which / 4), "--mobile-column": which % 3, "--mobile-row": Math.floor(which / 3),
        left: `calc(50% * ${1 - placement} + var(--slot-x) * ${placement})`,
        top: `calc(49% * ${1 - placement} + var(--slot-y) * ${placement})`,
        width: `calc(var(--featured-width) * ${1 - placement} + var(--pinned-width) * ${placement})`,
        opacity: previous || reducedMotion ? 1 : frameEase, zIndex: pinned ? which + 1 : 20,
        transform: `translate(-50%, -50%) translateY(${reducedMotion ? 0 : 18 * (1 - frameEase) - Math.sin(pin * Math.PI) * 35}px)` } as CSSProperties}>
        {item.photoIds.map(id => {
          const photo = manifest.cards.find(card => card.id === id)!;
          return <figure className="monthly-card" key={id} data-photo-id={id} style={{ transform: reducedMotion ? "none" : `perspective(900px) rotate(${-2 * (1 - travel) + tilts[which] * travel}deg) rotateX(${-Math.sin(pin * Math.PI) * 10}deg) scale(${(.96 + frameEase * .04) * (1 - press - seatPress)})` }}>
            <span className="monthly-tape" aria-hidden="true" style={{ opacity: clamp((pin - .72) / .28), transform: `translateX(-50%) rotate(-7deg) scaleY(${.6 + clamp((pin - .72) / .28) * .4})` }} />
            <div className="monthly-photo-slot" data-insert-progress={printing.toFixed(3)}>
            <img src={photo.src} alt={`ภาพความทรงจำเดือน${item.label}`} style={{ objectPosition: photo.focalPoint, transform: reducedMotion ? "none" : `translateY(${-105 * (1 - printed)}%) rotate(${-2 * (1 - printed)}deg)`, filter: printing < 1 ? "drop-shadow(0 6px 5px #42333935)" : "none" }} draggable={false}
              onError={() => setErrors(current => current.includes(id) ? current : [...current, id])} />
            <span className="monthly-insert-flash" aria-hidden="true" style={{ opacity: flash }} />
            </div>
            {errors.includes(id) && <span className="monthly-image-error">โหลดภาพไม่สำเร็จ</span>}
            <figcaption><span className="monthly-caption-heart" aria-hidden="true">♡</span>{item.label}<span className="monthly-caption-heart" aria-hidden="true">♡</span></figcaption>
          </figure>;
        })}
    </div>;
  }

  return <section className="romance-scene" aria-label={monthly ? `ความทรงจำเดือน ${month.month}` : "ขอบคุณที่อยู่ด้วยกันนะ"} data-month={month.month}>
    {(monthly || darkening) && <>
      <div className="rose-petals" aria-hidden="true" style={{ opacity: 1 - dark }}>
        {Array.from({ length: config.monthlyMontage.maxPetals.desktop }, (_, i) => {
          const fall = reducedMotion ? .1 + i * .08 : (total / (6500 + i * 430) + i * .137) % 1;
          return <span key={i} className="rose-petal" style={{ left: `${8 + i * 9 + Math.sin(total / 1600 + i) * (reducedMotion ? 0 : 7)}%`, top: `${fall * 120 - 10}%`, opacity: .35 + i % 4 * .1, width: 18 + i % 4 * 7, height: 18 + i % 4 * 7,
            backgroundPosition: `${i % 2 * 100}% ${Math.floor(i / 2) % 2 * 100}%`, transform: `rotate(${reducedMotion ? i * 38 : total / 30 + i * 48}deg) rotateY(${reducedMotion ? 0 : Math.sin(total / 850 + i) * 65}deg)`, filter: `blur(${i % 3 === 0 ? 1 : 0}px)` } as CSSProperties} />;
        })}
      </div>
      <div className="monthly-stage" aria-label="สมุดภาพความทรงจำ 12 เดือน" style={{ opacity: 1 - dark, transform: `scale(${1 - dark * .08})` }}>
        <header className="monthly-board-heading"><span aria-hidden="true">✧</span><h1 lang="en">Our Memories</h1><span aria-hidden="true">✧</span></header>
        {config.monthlyMontage.months.slice(0, index + 1).map((_, which) => renderMonth(which))}
        <div className="monthly-glint" aria-hidden="true" style={{ opacity: reducedMotion ? 0 : Math.max(0, 1 - local / 850) * .65 }}>✧</div>
      </div>
      {monthly && index === 0 && bookProgress < 1 && <div className="book-to-photo" aria-hidden="true" style={{ opacity: 1 - bookProgress, transform: `perspective(900px) rotateY(${-80 * bookProgress}deg) scale(${1 - bookProgress * .25})` }} />}
    </>}
    <div className="romance-darkness" aria-hidden="true" style={{ opacity: dark, background: darkening ? `radial-gradient(ellipse, rgba(8,9,22,${dark}) 0%, #080916 85%)` : config.ending.backgroundAtEnd }} />
    {(scene === "finale-heart" || scene === "finale-hold") && <div className="heart-finale">
      <div className="heart-composition">
      <svg className="finale-heart-art" viewBox="0 0 1000 900" fill="none" aria-label="ลายเส้นหัวใจ" role="img" data-draw-progress={heart.toFixed(3)}>
        <defs><linearGradient id="romance-heart-ink" x1="149" y1="180" x2="851" y2="785" gradientUnits="userSpaceOnUse"><stop stopColor="#EBA5B8" /><stop offset=".49" stopColor="#FFE3C5" /><stop offset="1" stopColor="#D78DA8" /></linearGradient><filter id="romance-heart-glow"><feGaussianBlur stdDeviation="11" /></filter></defs>
        <path d={heartPath} pathLength="1000" stroke="#F8B6C7" strokeOpacity=".37" strokeWidth="23" strokeLinecap="round" strokeLinejoin="round" filter="url(#romance-heart-glow)" strokeDasharray="1000" strokeDashoffset={1000 * (1 - (reducedMotion ? 1 : heart))} />
        <path d={heartPath} pathLength="1000" stroke="url(#romance-heart-ink)" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1000" strokeDashoffset={1000 * (1 - (reducedMotion ? 1 : heart))} />
      </svg>
      <h1 className="heart-message"><HandwrittenText text={config.ending.text} progress={text} reducedMotion={reducedMotion} /></h1>
      </div>
      {scene === "finale-hold" && <button className="text-button romance-replay" onClick={onReplay}>ดูเซอร์ไพรส์อีกครั้ง</button>}
    </div>}
  </section>;
}
