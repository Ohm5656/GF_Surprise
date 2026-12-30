"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import manifest from "@/config/memory-manifest.json";
import paths from "@/config/motion/collage-paths.json";
import { surprise } from "@/config/surprise";
import { durations, type ClockFrame } from "@/lib/scene-clock";
import { useAudioEffects } from "@/lib/use-experience-audio";

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const origins: Record<string, [number, number]> = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1], "upper-left": [-1, -1], "upper-right": [1, -1], "lower-left": [-1, 1], "lower-right": [1, 1] };

export function MemoryCollage({ frame, reducedMotion, failedAssets, loading, onNext }: { frame: ClockFrame; reducedMotion: boolean; failedAssets: string[]; loading: boolean; onNext: () => void }) {
  const audio = useAudioEffects();
  const [active, setActive] = useState(0);
  const [errors, setErrors] = useState<string[]>(failedAssets);
  const [geometry, setGeometry] = useState({ width: 1000, height: 650, distance: 3000, cardWidth: 200 });
  const viewport = useRef<HTMLDivElement>(null), metric = useRef<HTMLDivElement>(null), dialogRef = useRef<HTMLDialogElement>(null);
  const [transitionOffset, setTransitionOffset] = useState(0);
  const wasBrowsing = useRef(false), suppressClick = useRef(false);
  const mouseDrag = useRef<{ x: number; scroll: number } | null>(null);
  useEffect(() => {
    const measure = () => {
      if (!viewport.current || !metric.current) return;
      setGeometry({ width: viewport.current.clientWidth, height: viewport.current.clientHeight, distance: Math.max(0, metric.current.scrollWidth - viewport.current.clientWidth), cardWidth: metric.current.firstElementChild!.getBoundingClientRect().width });
    };
    measure(); const observer = new ResizeObserver(measure); observer.observe(viewport.current!);
    return () => observer.disconnect();
  }, []);
  const { scene, elapsed } = frame;
  const railStarted = useRef(false);
  useEffect(() => {
    if (scene !== "memory-rail" || frame.paused || elapsed < durations.morph || railStarted.current) return;
    railStarted.current = true;
    // One cue when the arranged photos begin travelling; never replay on resume.
    if (elapsed - durations.morph <= 120) audio?.play("rail-start");
  }, [audio, scene, elapsed, frame.paused]);
  const whooshed = useRef(new Set<string>());
  useEffect(() => {
    if (scene !== "memory-entrance" || frame.paused || reducedMotion) return;
    for (const [index, path] of paths.cards.entries()) {
      const cueAt = path.landAtMs + path.flightDurationMs * .32;
      if (elapsed < cueAt || whooshed.current.has(path.id)) continue;
      whooshed.current.add(path.id);
      if (elapsed - cueAt > 120) continue;
      const direction = origins[path.from][0];
      audio?.play("photo-whoosh", direction ? direction * .65 : (path.settledXPercent / 100 - .5) * .7, [.92, 1, 1.06, .96][index % 4]);
    }
  }, [audio, scene, elapsed, frame.paused, reducedMotion]);
  const rail = scene === "memory-rail" || scene === "memory-cta" || scene === "letter-transition";
  const morph = rail ? scene === "memory-rail" ? clamp(elapsed / durations.morph) : 1 : 0;
  const progress = scene === "memory-rail" ? clamp((elapsed - durations.morph) / durations.slide) : scene === "memory-cta" || scene === "letter-transition" ? 1 : 0;
  const cta = scene === "memory-cta";
  const travel = cta ? 0 : scene === "letter-transition" ? transitionOffset : progress * geometry.distance;
  const turn = scene === "letter-transition" ? clamp(elapsed / durations.letter) : 0;
  const card = manifest.cards[active];
  function navigate(offset: number) { setActive(index => (index + offset + 16) % 16); }
  useLayoutEffect(() => {
    const node = viewport.current;
    if (!node) return;
    if (cta && !wasBrowsing.current) node.scrollLeft = geometry.distance;
    else if (!cta && wasBrowsing.current) node.scrollLeft = 0;
    wasBrowsing.current = cta;
  }, [cta, geometry.distance]);

  return <section className={`memory-motion ${rail ? "is-rail" : ""}`} aria-label="ภาพความทรงจำ 16 ภาพ" data-slide-progress={progress.toFixed(3)}>
    <header className="rail-heading" style={{ opacity: rail ? morph : 0 }}><h1 className="new-year-title">{surprise.newYearTitle}</h1><p className="rail-year">{surprise.year}</p></header>
    <div ref={viewport} className={`motion-viewport ${cta ? "is-browsable" : ""}`} role="region" aria-label="เลื่อนดูภาพความทรงจำ" tabIndex={cta ? 0 : -1}
      onPointerDown={event => {
        suppressClick.current = false;
        if (!cta || event.pointerType !== "mouse" || event.button !== 0) return;
        mouseDrag.current = { x: event.clientX, scroll: event.currentTarget.scrollLeft };
      }}
      onPointerMove={event => {
        const drag = mouseDrag.current;
        if (!drag || !cta) return;
        if (Math.abs(event.clientX - drag.x) > 5) {
          suppressClick.current = true;
          event.currentTarget.setPointerCapture(event.pointerId);
          event.currentTarget.scrollLeft = drag.scroll + drag.x - event.clientX;
        }
      }}
      onPointerUp={() => { mouseDrag.current = null; }} onPointerCancel={() => { mouseDrag.current = null; }} onLostPointerCapture={() => { mouseDrag.current = null; }}
      onClickCapture={event => { if (suppressClick.current) { event.preventDefault(); event.stopPropagation(); } }}
      onKeyDown={event => {
        if (!cta || event.target !== event.currentTarget) return;
        const node = event.currentTarget;
        if (event.key === "Home") node.scrollLeft = 0;
        else if (event.key === "End") node.scrollLeft = node.scrollWidth;
        else if (event.key === "ArrowLeft") node.scrollLeft -= geometry.cardWidth + 18;
        else if (event.key === "ArrowRight") node.scrollLeft += geometry.cardWidth + 18;
        else return;
        event.preventDefault();
      }}>
      <div ref={metric} className="rail-metric" aria-hidden="true">{manifest.cards.map(photo => <span key={photo.id} />)}</div>
      {manifest.cards.map((photo, index) => {
        const path = paths.cards[index], small = geometry.width < 601;
        const width = small ? geometry.width * .235 : geometry.width * photo.width / 100;
        const x = small ? geometry.width * (.14 + index % 4 * .24) : geometry.width * (.08 + path.settledXPercent * .0084);
        const y = small ? geometry.height * (.14 + Math.floor(index / 4) * .23) : geometry.height * (.12 + path.settledYPercent * .008);
        const flight = scene === "memory-entrance" ? clamp((elapsed - path.landAtMs) / path.flightDurationMs) : 1;
        const ease = 1 - Math.pow(1 - flight, 3);
        const from = origins[path.from];
        const floatTime = scene === "memory-float" ? elapsed : 0;
        const wave = Math.sin(floatTime / paths.float.periodMs * Math.PI * 2 + path.floatPhaseDeg * Math.PI / 180);
        const floating = scene === "memory-float" && !reducedMotion;
        const railX = 24 + geometry.cardWidth / 2 + index * (geometry.cardWidth + 18) - travel;
        const t = rail ? (scene === "memory-rail" ? morph : 1) : 0;
        const cx = mix(x + (reducedMotion ? 0 : from[0] * geometry.width * 1.5 * (1 - ease)), railX, t) + (index % 2 ? 1 : -1) * turn * geometry.width;
        const cy = mix(y + (reducedMotion ? 0 : from[1] * geometry.height * 1.5 * (1 - ease)) + (floating ? wave * path.floatAmplitudePx : 0), geometry.height * .52, t);
        const rotation = mix(mix(path.startingRotationDeg, path.settledRotationDeg, ease) + (floating ? wave * path.floatTiltDeg : 0), (index % 3 - 1) * 2, t);
        const failed = errors.includes(photo.src);
        return <button key={photo.id} className="motion-photo" data-memory-id={photo.id} data-month={photo.month} data-from={path.from} disabled={!cta}
          aria-label={`เปิดภาพความทรงจำ ${index + 1}`} onClick={() => { setActive(index); dialogRef.current?.showModal(); }}
          style={{ width: mix(width, geometry.cardWidth, t), left: cx, top: cy, opacity: reducedMotion ? flight : Math.min(1, flight * 5), zIndex: rail ? index + 1 : path.depth, transform: `translate(-50%, -50%) rotate(${rotation}deg) scale(${mix(.85, 1, ease)})` }}>
          <figure><img src={photo.src} alt={`ภาพความทรงจำ ${index + 1}`} style={{ objectPosition: photo.focalPoint, height: mix(small ? geometry.height * .15 : Math.min(200, Math.max(110, geometry.height * .23)), geometry.height * .23, t) }} draggable={false}
            onError={() => setErrors(current => current.includes(photo.src) ? current : [...current, photo.src])}
            onLoad={() => setErrors(current => current.includes(photo.src) ? current.filter(src => src !== photo.src) : current)} />
            {failed && <span className="asset-error">โหลดภาพไม่สำเร็จ</span>}
            {(photo.caption || surprise.collage.showMonths) && <figcaption>{photo.caption || photo.month}</figcaption>}
          </figure>
        </button>;
      })}
      {loading && <p className="asset-status" role="status">กำลังเตรียมภาพความทรงจำ…</p>}
    </div>
    <footer className="rail-footer" style={{ opacity: rail ? (scene === "memory-rail" ? morph : 1) : 0 }}>
      <p className="anniversary-title">{surprise.anniversaryTitle}</p>
      {cta && <p className="rail-browse-hint">ปัดซ้าย–ขวาเพื่อดูรูปได้เลย</p>}
      {cta && <button className="primary-button memory-continue" onClick={() => { setTransitionOffset(viewport.current?.scrollLeft ?? geometry.distance); onNext(); }}>กดเพื่อไปต่อ</button>}
      {cta && errors.length > 0 && <div role="status"><p>มีภาพโหลดไม่สำเร็จ {errors.length} ใบ สามารถไปต่อได้</p><button className="text-button" onClick={() => viewport.current?.querySelectorAll("img").forEach(img => { if (errors.some(src => img.src.endsWith(src))) img.src = `${img.src.split("?")[0]}?retry=${Date.now()}`; })}>ลองโหลดรูปอีกครั้ง</button></div>}
    </footer>
    {scene === "letter-transition" && <div className="paper-portal" aria-label="กำลังเปิดจดหมาย" style={{ opacity: Math.sin(turn * Math.PI / 2) }}><div style={{ transform: `perspective(900px) rotateY(${-165 * turn}deg) scale(${1 + turn * .4})` }} /></div>}
    <dialog ref={dialogRef} className="memory-lightbox" aria-label="ภาพความทรงจำขนาดใหญ่" onClick={event => { if (event.target === event.currentTarget) dialogRef.current?.close(); }} onKeyDown={event => { if (event.key === "ArrowLeft") navigate(-1); if (event.key === "ArrowRight") navigate(1); }}>
      <div className="lightbox-content"><button className="text-button lightbox-close" onClick={() => dialogRef.current?.close()} aria-label="ปิดภาพ">×</button><img src={card.src} alt={`ภาพความทรงจำ ${active + 1} ขนาดใหญ่`} />
        <div className="lightbox-controls"><button className="text-button" aria-label="ภาพก่อนหน้า" onClick={() => navigate(-1)}>←</button><span aria-live="polite">{active + 1} / 16</span><button className="text-button" aria-label="ภาพถัดไป" onClick={() => navigate(1)}>→</button></div></div>
    </dialog>
  </section>;
}
