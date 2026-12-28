"use client";

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { surprise } from "@/config/surprise";
import { assets, assetUrl, pieceStyle, shuffledPieces, type PuzzlePiece } from "@/lib/assets";

type Drag = {
  piece: PuzzlePiece; pointerId: number;
  startX: number; startY: number; x: number; y: number;
  width: number; height: number; moved: boolean;
};

export function Puzzle({ onComplete }: { onComplete: () => void }) {
  const [placed, setPlaced] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [wrong, setWrong] = useState<string | null>(null);
  const [hint, setHint] = useState(false);
  const [status, setStatus] = useState("เลือกชิ้นภาพเพื่อเริ่มต่อได้เลย");
  const boardRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wrongTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const complete = placed.length === assets.puzzle.pieces.length;

  useEffect(() => {
    if (!complete) return;
    const timer = setTimeout(onComplete, surprise.timing.puzzleCompleteMs);
    return () => clearTimeout(timer);
  }, [complete, onComplete]);

  useEffect(() => () => {
    if (hintTimer.current) clearTimeout(hintTimer.current);
    if (wrongTimer.current) clearTimeout(wrongTimer.current);
  }, []);

  function place(pieceId: string, targetId: string) {
    if (placed.includes(pieceId) || placed.includes(targetId)) return;
    if (pieceId === targetId) {
      setPlaced((current) => current.includes(pieceId) ? current : [...current, pieceId]);
      setSelected(null);
      setWrong(null);
      setStatus(placed.length === 11 ? surprise.puzzle.completed : "ถูกต้อง! เลือกชิ้นต่อไปได้เลย");
    } else {
      setWrong(targetId);
      setStatus("ชิ้นนี้ยังไม่ตรง ลองอีกช่องหนึ่งนะ");
      if (wrongTimer.current) clearTimeout(wrongTimer.current);
      wrongTimer.current = setTimeout(() => setWrong(null), 650);
    }
  }

  function pointerDown(event: PointerEvent<HTMLButtonElement>, piece: PuzzlePiece) {
    if (!event.isPrimary || event.button !== 0 || complete) return;
    const board = boardRef.current?.getBoundingClientRect();
    if (!board) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    suppressClick.current = false;
    const next: Drag = {
      piece, pointerId: event.pointerId,
      startX: event.clientX, startY: event.clientY,
      x: event.clientX, y: event.clientY,
      width: (piece.viewBox[2] / assets.image.width) * board.width,
      height: (piece.viewBox[3] / assets.image.height) * board.height,
      moved: false,
    };
    dragRef.current = next;
    setSelected(piece.id);
  }

  function pointerMove(event: PointerEvent<HTMLButtonElement>) {
    const current = dragRef.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const moved = current.moved || Math.hypot(event.clientX - current.startX, event.clientY - current.startY) > 6;
    const next = { ...current, x: event.clientX, y: event.clientY, moved };
    dragRef.current = next;
    if (moved) {
      event.preventDefault();
      setDrag(next);
    }
  }

  function pointerUp(event: PointerEvent<HTMLButtonElement>) {
    const current = dragRef.current;
    if (!current || current.pointerId !== event.pointerId) return;
    if (current.moved) {
      suppressClick.current = true;
      const board = boardRef.current?.getBoundingClientRect();
      if (board) {
        const x = event.clientX - board.left;
        const y = event.clientY - board.top;
        if (x >= 0 && x < board.width && y >= 0 && y < board.height) {
          const col = Math.floor((x / board.width) * assets.puzzle.columns);
          const row = Math.floor((y / board.height) * assets.puzzle.rows);
          place(current.piece.id, `r${row + 1}-c${col + 1}`);
        } else {
          setStatus("วางชิ้นภาพบนกระดาน หรือแตะช่องที่ต้องการ");
        }
      }
    }
    cancelDrag();
  }

  function cancelDrag() {
    dragRef.current = null;
    setDrag(null);
  }

  function restart() {
    setPlaced([]);
    setSelected(null);
    setWrong(null);
    setHint(false);
    if (hintTimer.current) clearTimeout(hintTimer.current);
    cancelDrag();
    setStatus("เริ่มใหม่แล้ว เลือกชิ้นภาพได้เลย");
  }

  function showHint() {
    setHint(true);
    setStatus("ดูภาพต้นฉบับสักครู่ แล้วลองต่ออีกครั้ง");
    if (hintTimer.current) clearTimeout(hintTimer.current);
    hintTimer.current = setTimeout(() => setHint(false), 2500);
  }

  return (
    <section className="puzzle-scene scene-enter w-full" aria-labelledby="puzzle-heading">
      <header className="mb-5 text-center sm:mb-7">
        <p className="eyebrow mb-3">PIECE BY PIECE</p>
        <h1 id="puzzle-heading" className="scene-heading">{surprise.puzzle.title}</h1>
        <p className="scene-description mt-2">{surprise.puzzle.subtitle}</p>
      </header>

      <div className="puzzle-workspace">
        <div className="board-column">
          <div className="board-topline flex items-center justify-between">
            <span className="flex items-center gap-2"><span className="tiny-star">✧</span> THE HIDDEN PICTURE</span>
            <span className="tabular-nums" aria-label={`ต่อแล้ว ${placed.length} จาก 12 ชิ้น`}>{String(placed.length).padStart(2, "0")} <span className="text-white/35">/ 12</span></span>
          </div>
          <div ref={boardRef} className={`puzzle-board ${complete ? "is-complete" : ""}`}
            data-testid="puzzle-board" aria-label="กระดานจิ๊กซอ 4 คอลัมน์ 3 แถว">
            <img className="board-base" src={assetUrl("puzzle/puzzle-board.svg")} alt="" draggable={false} />
            <div className="board-targets">
              {assets.puzzle.pieces.map((piece) => (
                <button key={piece.id} type="button" data-target-id={piece.id}
                  className={`board-target ${selected && !placed.includes(piece.id) ? "is-available" : ""} ${wrong === piece.id ? "is-wrong" : ""}`}
                  aria-label={`ช่องแถว ${piece.row + 1} คอลัมน์ ${piece.col + 1}${placed.includes(piece.id) ? " วางแล้ว" : ""}`}
                  disabled={placed.includes(piece.id) || complete}
                  onClick={() => selected ? place(selected, piece.id) : setStatus("แตะเลือกชิ้นภาพด้านล่างก่อน แล้วแตะช่องนี้")}>
                  {!placed.includes(piece.id) && <span className="slot-dot" />}
                </button>
              ))}
            </div>
            <div className="placed-pieces" aria-hidden="true">
              {assets.puzzle.pieces.filter((piece) => placed.includes(piece.id)).map((piece) => (
                <img key={piece.id} src={assetUrl(piece.file)} alt="" className="placed-piece"
                  style={pieceStyle(piece)} draggable={false} />
              ))}
            </div>
            {hint && !complete && <img className="puzzle-hint" src={assetUrl(assets.image.file)} alt="ภาพต้นฉบับสำหรับช่วยต่อ" />}
            {complete && <img className="assembled-image" src={assetUrl("puzzle/puzzle-assembled.svg")} alt="ภาพจิ๊กซอที่ประกอบครบแล้ว" />}
          </div>
          <div className="puzzle-progress" role="progressbar" aria-label="ความคืบหน้าจิ๊กซอ" aria-valuemin={0} aria-valuemax={12} aria-valuenow={placed.length}>
            <span style={{ width: `${(placed.length / 12) * 100}%` }} />
          </div>
        </div>

        <div className="tray-column">
          <div className="tray-topline flex items-center justify-between">
            <span>ชิ้นส่วนของภาพ</span>
            <button type="button" onClick={showHint} disabled={complete} className="text-button" aria-label="ดูภาพต้นฉบับชั่วคราว">ดูภาพใบ้ <span aria-hidden="true">↗</span></button>
          </div>
          <div className="piece-tray" aria-label="ชิ้นจิ๊กซอที่ยังไม่ได้วาง">
            {shuffledPieces().map((piece, index) => {
              const isPlaced = placed.includes(piece.id);
              return (
                <button key={piece.id} type="button" data-piece-id={piece.id}
                  className={`piece-button ${selected === piece.id ? "is-selected" : ""} ${isPlaced ? "is-placed" : ""} ${drag?.piece.id === piece.id ? "is-dragging" : ""}`}
                  aria-label={`ชิ้นภาพ ${index + 1}${isPlaced ? " วางแล้ว" : ""}`} aria-pressed={selected === piece.id}
                  disabled={isPlaced || complete}
                  onPointerDown={(event) => pointerDown(event, piece)}
                  onPointerMove={pointerMove} onPointerUp={pointerUp}
                  onPointerCancel={cancelDrag} onLostPointerCapture={cancelDrag}
                  onClick={() => {
                    if (suppressClick.current) { suppressClick.current = false; return; }
                    setSelected(piece.id);
                    setStatus("เลือกแล้ว แตะช่องที่ตรงกับชิ้นภาพบนกระดาน");
                  }}>
                  {isPlaced ? <span className="placed-check" aria-hidden="true">✓</span> : <img src={assetUrl(piece.file)} alt="" draggable={false} />}
                </button>
              );
            })}
          </div>
          <p className="puzzle-instruction">{surprise.puzzle.instruction}</p>
        </div>
      </div>
      <div className="puzzle-bottom flex items-center justify-between gap-4">
        <p role="status" className={complete ? "text-[#f7d879]" : "text-[#aaa9c8]"}>{status}</p>
        <button type="button" className="text-button shrink-0" onClick={restart} disabled={complete}>↺ เริ่มใหม่</button>
      </div>
      {drag?.moved && createPortal(
        <img src={assetUrl(drag.piece.file)} alt="" className="drag-ghost" draggable={false}
          style={{ left: drag.x - drag.width / 2, top: drag.y - drag.height / 2, width: drag.width, height: drag.height } as CSSProperties} />,
        document.body,
      )}
    </section>
  );
}
