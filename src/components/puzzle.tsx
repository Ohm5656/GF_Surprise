"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { assets, assetUrl, initialOrder, piecePosition } from "@/lib/assets";
import { surprise } from "@/config/surprise";

type Drag = { slot: number; pointerId: number; startX: number; startY: number; dx: number; dy: number; moved: boolean };

export function Puzzle({ onComplete }: { onComplete: () => void }) {
  const [order, setOrder] = useState([...initialOrder]);
  const [selected, setSelected] = useState<number | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [hint, setHint] = useState(false);
  const [status, setStatus] = useState("");
  const boardRef = useRef<HTMLDivElement>(null);
  const activeDrag = useRef<Drag | null>(null);
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const complete = order.every((piece, slot) => piece === slot);

  useEffect(() => {
    if (!complete) return;
    const timer = setTimeout(onComplete, surprise.timing.puzzleCompleteMs);
    return () => clearTimeout(timer);
  }, [complete, onComplete]);

  useEffect(() => () => { if (hintTimer.current) clearTimeout(hintTimer.current); }, []);

  function swap(from: number, to: number) {
    if (from === to || complete) { setSelected(null); return; }
    setOrder((current) => {
      const next = [...current];
      [next[from], next[to]] = [next[to], next[from]];
      return next;
    });
    setSelected(null);
    setStatus("สลับชิ้นภาพแล้ว");
  }

  function choose(slot: number) {
    if (selected === null) { setSelected(slot); setStatus("เลือกอีกชิ้นเพื่อสลับตำแหน่ง"); }
    else swap(selected, slot);
  }

  function pointerDown(event: PointerEvent<HTMLButtonElement>, slot: number) {
    if (!event.isPrimary || event.button !== 0 || complete) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    activeDrag.current = { slot, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, dx: 0, dy: 0, moved: false };
  }

  function pointerMove(event: PointerEvent<HTMLButtonElement>) {
    const current = activeDrag.current;
    const bounds = boardRef.current?.getBoundingClientRect();
    if (!current || current.pointerId !== event.pointerId || !bounds) return;
    const moved = current.moved || Math.hypot(event.clientX - current.startX, event.clientY - current.startY) > 6;
    const next = { ...current, moved, dx: (event.clientX - current.startX) * assets.image.width / bounds.width, dy: (event.clientY - current.startY) * assets.image.height / bounds.height };
    activeDrag.current = next;
    if (moved) { event.preventDefault(); setDrag(next); }
  }

  function cancelDrag() { activeDrag.current = null; setDrag(null); }

  function pointerUp(event: PointerEvent<HTMLButtonElement>) {
    const current = activeDrag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    if (current.moved) {
      const bounds = boardRef.current?.getBoundingClientRect();
      if (bounds) {
        const x = event.clientX - bounds.left;
        const y = event.clientY - bounds.top;
        if (x >= 0 && x < bounds.width && y >= 0 && y < bounds.height) {
          swap(current.slot, Math.floor(y / bounds.height * 3) * 3 + Math.floor(x / bounds.width * 3));
        }
      }
    } else choose(current.slot);
    cancelDrag();
  }

  function showHint() {
    setHint(true);
    if (hintTimer.current) clearTimeout(hintTimer.current);
    hintTimer.current = setTimeout(() => setHint(false), 2500);
  }

  function restart() {
    if (hintTimer.current) clearTimeout(hintTimer.current);
    setHint(false); setOrder([...initialOrder]); setSelected(null); cancelDrag(); setStatus("เริ่มใหม่แล้ว");
  }

  function renderPiece(slot: number, floating = false) {
    const piece = assets.puzzle.pieces[order[slot]];
    const position = piecePosition(piece, slot);
    return <image key={slot} href={assetUrl(piece.file)} {...position} preserveAspectRatio="none"
      opacity={drag?.slot === slot && !floating ? .3 : 1}
      transform={floating && drag ? `translate(${drag.dx} ${drag.dy})` : undefined} />;
  }

  return (
    <section className="puzzle-scene scene-enter text-center" aria-labelledby="puzzle-heading">
      <h1 id="puzzle-heading">{surprise.puzzle.title}</h1>
      <p className="puzzle-instruction">{surprise.puzzle.instruction}</p>
      <div ref={boardRef} className={`puzzle-board ${complete ? "is-complete" : ""}`} data-testid="puzzle-board" data-complete={complete} aria-label="กระดานจิ๊กซอ 3 คอลัมน์ 3 แถว">
        <img className="board-base" src={assetUrl("puzzle/puzzle-board.svg")} alt="" draggable={false} />
        <svg className="puzzle-images" viewBox="0 0 2048 1536" aria-hidden="true">
          {order.map((_, slot) => renderPiece(slot))}
          {drag && renderPiece(drag.slot, true)}
        </svg>
        <div className="board-targets">
          {order.map((piece, slot) => <button key={slot} type="button" data-slot={slot} data-piece-id={assets.puzzle.pieces[piece].id}
            className={selected === slot ? "is-selected" : ""} aria-pressed={selected === slot}
            aria-label={`ชิ้นภาพช่องแถว ${Math.floor(slot / 3) + 1} คอลัมน์ ${slot % 3 + 1}`} disabled={complete}
            onClick={(event) => { if (event.detail === 0) choose(slot); }} onPointerDown={(e) => pointerDown(e, slot)} onPointerMove={pointerMove} onPointerUp={pointerUp}
            onPointerCancel={cancelDrag} onLostPointerCapture={cancelDrag}
            onKeyDown={(event) => { if (event.key === "Escape") { setSelected(null); cancelDrag(); } }} />)}
        </div>
        {hint && !complete && <img className="puzzle-hint" src={assetUrl(assets.image.file)} alt="ภาพต้นฉบับสำหรับช่วยต่อ" />}
        {complete && <img className="assembled-image" src={assetUrl("puzzle/puzzle-assembled.svg")} alt="ภาพจิ๊กซอที่ประกอบครบแล้ว" />}
      </div>
      <div className="puzzle-tools flex justify-center gap-6">
        <button className="text-button" type="button" onClick={showHint} disabled={complete}>ดูภาพใบ้</button>
        <button className="text-button" type="button" onClick={restart} disabled={complete}>เริ่มใหม่</button>
      </div>
      <p className="sr-only" role="status">{complete ? surprise.puzzle.completed : status}</p>
    </section>
  );
}
