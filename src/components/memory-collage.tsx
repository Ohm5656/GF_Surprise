"use client";

import { useRef, useState, type CSSProperties } from "react";
import manifest from "@/config/memory-manifest.json";
import { surprise } from "@/config/surprise";

export function MemoryCollage({ onNext }: { onNext: () => void }) {
  const [active, setActive] = useState(0);
  const [settled, setSettled] = useState<string[]>([]);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const card = manifest.cards[active];

  function open(index: number) { setActive(index); dialogRef.current?.showModal(); }
  function navigate(offset: number) { setActive(index => (index + offset + manifest.cards.length) % manifest.cards.length); }

  return <section className="collage-scene" aria-label="คอลลาจความทรงจำ 16 ภาพ">
    <div className="collage-canvas">
      {manifest.cards.map((photo, index) => <button type="button" className="collage-card" key={photo.id} data-memory-id={photo.id} data-month={photo.month}
        data-settled={settled.includes(photo.id)} onAnimationEnd={() => setSettled(current => current.includes(photo.id) ? current : [...current, photo.id])}
        aria-label={`เปิดภาพความทรงจำ ${index + 1}`} onClick={() => open(index)} style={{
          "--card-x": `${8 + photo.x * .84}%`, "--card-y": `${12 + photo.y * .8}%`, "--card-width": `${photo.width}%`,
          "--rotation": `${photo.rotate}deg`, "--delay": `${index * 80}ms`, "--layer": photo.z,
          "--from-x": index % 2 === 0 ? "-100vw" : "100vw", "--from-y": index % 3 === 0 ? "-100vh" : "100vh",
        } as CSSProperties}>
        <figure><img src={photo.src} alt={`ภาพความทรงจำ ${index + 1}`} style={{ objectPosition: photo.focalPoint }} draggable={false} />
          {(photo.caption || surprise.collage.showMonths) && <figcaption>{photo.caption || photo.month}</figcaption>}
        </figure>
      </button>)}
    </div>
    <div className="collage-actions"><button className="primary-button" type="button" onClick={onNext}>{surprise.collage.button}</button></div>
    <dialog ref={dialogRef} className="memory-lightbox" aria-label="ภาพความทรงจำขนาดใหญ่" onClick={event => { if (event.target === event.currentTarget) dialogRef.current?.close(); }}
      onKeyDown={event => { if (event.key === "ArrowLeft") navigate(-1); if (event.key === "ArrowRight") navigate(1); }}>
      <div className="lightbox-content">
        <button type="button" className="lightbox-close text-button" onClick={() => dialogRef.current?.close()} aria-label="ปิดภาพ">×</button>
        <img src={card.src} alt={`ภาพความทรงจำ ${active + 1} ขนาดใหญ่`} />
        {card.caption && <p>{card.caption}</p>}
        <div className="lightbox-controls"><button type="button" className="text-button" aria-label="ภาพก่อนหน้า" onClick={() => navigate(-1)}>←</button><span aria-live="polite">{active + 1} / 16</span><button type="button" className="text-button" aria-label="ภาพถัดไป" onClick={() => navigate(1)}>→</button></div>
      </div>
    </dialog>
  </section>;
}
