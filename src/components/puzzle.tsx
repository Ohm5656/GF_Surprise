"use client";

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { assets, assetUrl, piecePosition } from "@/lib/assets";
import trayLayout from "@/config/puzzle-tray-layout.json";
import { surprise } from "@/config/surprise";
import { useAudioEffects } from "@/lib/use-experience-audio";

type Drag = { piece: number; pointerId: number; startX: number; startY: number; x: number; y: number; width: number; height: number; dx: number; dy: number; moved: boolean };

export function Puzzle({ onComplete, onRestart, completeElapsed }: { onComplete: () => void; onRestart: () => void; completeElapsed: number | null }) {
  const audio = useAudioEffects();
  const [placed, setPlaced] = useState<number[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [near, setNear] = useState<number | null>(null);
  const [snapOffsets, setSnapOffsets] = useState<Record<number, { x: number; y: number }>>({});
  const [hint, setHint] = useState(false);
  const [status, setStatus] = useState("");
  const boardRef = useRef<HTMLDivElement>(null);
  const activeDrag = useRef<Drag | null>(null);
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const complete = placed.length === 9;

  useEffect(() => () => { if (hintTimer.current) clearTimeout(hintTimer.current); }, []);

  function place(piece: number, slot: number) {
    if (piece !== slot) { setStatus("ยังไม่ตรงช่อง ลองอีกครั้งนะ"); audio?.play("mistake"); return; }
    const current = activeDrag.current;
    const bounds = boardRef.current?.getBoundingClientRect();
    if (current?.moved && bounds) {
      const viewBox = assets.puzzle.pieces[piece].viewBox;
      setSnapOffsets(offsets => ({ ...offsets, [piece]: {
        x: (current.x + current.dx - bounds.left) / bounds.width * assets.image.width - viewBox[0],
        y: (current.y + current.dy - bounds.top) / bounds.height * assets.image.height - viewBox[1],
      } }));
    }
    setPlaced(current => current.includes(piece) ? current : [...current, piece]);
    if (placed.length === 8) { onComplete(); audio?.play("puzzle-complete"); }
    setSelected(null);
    setStatus(`วางชิ้นภาพแล้ว ${placed.length + 1} จาก 9 ชิ้น`);
  }

  function targetAt(x: number, y: number) {
    const bounds = boardRef.current?.getBoundingClientRect();
    if (!bounds || x < bounds.left || x >= bounds.right || y < bounds.top || y >= bounds.bottom) return null;
    return Math.floor((y - bounds.top) / bounds.height * 3) * 3 + Math.floor((x - bounds.left) / bounds.width * 3);
  }

  function pointerDown(event: PointerEvent<HTMLButtonElement>, piece: number) {
    if (!event.isPrimary || event.button !== 0 || placed.includes(piece)) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    event.currentTarget.setPointerCapture(event.pointerId);
    setSelected(null);
    activeDrag.current = { piece, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height, dx: 0, dy: 0, moved: false };
  }

  function pointerMove(event: PointerEvent<HTMLButtonElement>) {
    const current = activeDrag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const next = { ...current, dx: event.clientX - current.startX, dy: event.clientY - current.startY, moved: current.moved || Math.hypot(event.clientX - current.startX, event.clientY - current.startY) > 6 };
    activeDrag.current = next;
    if (next.moved) {
      event.preventDefault(); setDrag(next); setNear(targetAt(event.clientX, event.clientY));
    }
  }

  function cancelDrag() { activeDrag.current = null; setDrag(null); setNear(null); }

  function pointerUp(event: PointerEvent<HTMLButtonElement>) {
    const current = activeDrag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    if (current.moved) {
      const target = targetAt(event.clientX, event.clientY);
      if (target !== null) place(current.piece, target);
      else setStatus("ชิ้นภาพกลับมาที่ถาดแล้ว");
    } else { setSelected(current.piece); setStatus(`เลือกชิ้นภาพ ${current.piece + 1} แล้ว เลือกช่องบนกระดาน`); }
    cancelDrag();
  }

  function restart() {
    if (hintTimer.current) clearTimeout(hintTimer.current);
    setHint(false); setPlaced([]); setSnapOffsets({}); setSelected(null); cancelDrag(); setStatus("เริ่มใหม่แล้ว"); onRestart();
  }

  function showHint() {
    if (!hint) audio?.play("ui-open");
    setHint(value => !value);
    if (hintTimer.current) clearTimeout(hintTimer.current);
    hintTimer.current = setTimeout(() => setHint(false), 2500);
  }

  return <section className="puzzle-scene scene-enter text-center" aria-labelledby="puzzle-heading" aria-describedby="puzzle-instruction" onKeyDown={event => {
    if (event.key === "Escape") { setSelected(null); cancelDrag(); setHint(false); }
  }}>
    <h1 id="puzzle-heading">{surprise.puzzle.title}</h1>
    <p id="puzzle-instruction" className="sr-only">{surprise.puzzle.instruction}</p>
    <div className="puzzle-workspace">
      <div ref={boardRef} className={`puzzle-board ${complete ? "is-complete" : ""}`} data-testid="puzzle-board" data-complete={complete} aria-label="กระดานจิ๊กซอ 3 คอลัมน์ 3 แถว">
        <img className="board-base" src="/interaction/puzzle-board.svg" alt="" draggable={false} />
        <svg className="puzzle-images" viewBox="0 0 2048 1536" aria-hidden="true">
          {placed.map(index => <image key={index} href={assetUrl(assets.puzzle.pieces[index].file)} {...piecePosition(assets.puzzle.pieces[index], index)} preserveAspectRatio="none" className="placed-piece"
            style={{ "--snap-x": `${snapOffsets[index]?.x ?? 0}px`, "--snap-y": `${snapOffsets[index]?.y ?? 0}px` } as CSSProperties} />)}
        </svg>
        <div className="board-targets">
          {assets.puzzle.pieces.map((piece, slot) => <button key={piece.id} type="button" data-slot={slot} data-placed={placed.includes(slot)}
            className={`${near === slot ? "is-near" : ""} ${selected === slot ? "is-matching" : ""}`} disabled={placed.includes(slot)}
            aria-label={`ช่องแถว ${piece.row + 1} คอลัมน์ ${piece.col + 1}${placed.includes(slot) ? " วางแล้ว" : ""}`}
            onClick={() => { if (selected !== null) place(selected, slot); else setStatus("เลือกชิ้นภาพจากด้านนอกก่อนนะ"); }} />)}
        </div>
        {hint && !complete && <img className="puzzle-hint" src={assetUrl(assets.image.file)} alt="ภาพต้นฉบับสำหรับช่วยต่อ" />}
        {complete && <img className="assembled-image" src={assetUrl(assets.image.file)} alt="ภาพคู่ที่ประกอบครบแล้ว" />}
        {complete && <div className="puzzle-success" aria-hidden="true" style={{ opacity: Math.max(0, 1 - (completeElapsed ?? 0) / 650), backgroundPosition: `${(completeElapsed ?? 0) / 650 * 100}% 50%` }}><span>✧</span><span>✧</span><span>✧</span></div>}
      </div>
      <div className="piece-tray" role="group" aria-label="ชิ้นภาพรอบกระดาน เลื่อนเพื่อเลือกชิ้นภาพ">
        {assets.puzzle.pieces.map((piece, index) => {
          const layout = trayLayout.desktop.pieces[index];
          return <div key={piece.id} className={`tray-position ${placed.includes(index) ? "is-placed" : ""}`} style={{ "--tray-x": `${layout.x}%`, "--tray-y": `${layout.y}%`, "--rotation": `${layout.rotate}deg` } as CSSProperties}>
            <button type="button" className={`tray-piece ${selected === index ? "is-selected" : ""} ${drag?.piece === index ? "is-dragging" : ""}`}
              data-piece-id={piece.id} disabled={placed.includes(index)} aria-pressed={selected === index} aria-label={`ชิ้นภาพ ${index + 1}`}
              style={{ aspectRatio: `${piece.viewBox[2]} / ${piece.viewBox[3]}`, "--drag-x": `${drag?.piece === index ? drag.dx : 0}px`, "--drag-y": `${drag?.piece === index ? drag.dy : 0}px` } as CSSProperties}
              onClick={event => { if (event.detail === 0) { setSelected(index); setStatus(`เลือกชิ้นภาพ ${index + 1} แล้ว เลือกช่องบนกระดาน`); } }}
              onPointerDown={event => pointerDown(event, index)} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={cancelDrag} onLostPointerCapture={cancelDrag}>
              <img src={assetUrl(piece.file)} alt="" draggable={false} />
            </button>
          </div>;
        })}
      </div>
      {drag && <img className="drag-preview" src={assetUrl(assets.puzzle.pieces[drag.piece].file)} alt="" draggable={false}
        style={{ left: drag.x + drag.dx, top: drag.y + drag.dy, width: drag.width, height: drag.height }} />}
    </div>
    <div className="puzzle-tools flex justify-center gap-6">
      <button className="text-button" type="button" onClick={showHint} disabled={complete} aria-pressed={hint}>ดูภาพใบ้</button>
      <button className="text-button" type="button" onClick={restart}>เริ่มใหม่</button>
    </div>
    <p className="puzzle-progress" role="status">{complete ? surprise.puzzle.completed : `${placed.length} / 9`}</p>
    <p className="sr-only" role="status">{status}</p>
  </section>;
}
