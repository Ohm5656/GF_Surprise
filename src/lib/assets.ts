import manifest from "../../public/reference-assets/asset-manifest.json";

export const assets = manifest;
export type PuzzlePiece = (typeof manifest.puzzle.pieces)[number];
export const assetUrl = (path: string) => `/reference-assets/${path}`;
export const initialOrder = [4, 0, 8, 1, 6, 3, 7, 5, 2];

/** Preserve original SVG extents and tabs while moving the piece to a new cell. */
export function piecePosition(piece: PuzzlePiece, slot: number) {
  const row = Math.floor(slot / manifest.puzzle.columns);
  const col = slot % manifest.puzzle.columns;
  return {
    x: piece.viewBox[0] + (col - piece.col) * manifest.puzzle.cellWidth,
    y: piece.viewBox[1] + (row - piece.row) * manifest.puzzle.cellHeight,
    width: piece.viewBox[2],
    height: piece.viewBox[3],
  };
}
