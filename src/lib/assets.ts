import manifest from "../../public/new-year-assets/asset-manifest.json";

export const assets = manifest;
export type PuzzlePiece = (typeof manifest.puzzle.pieces)[number];
export const assetUrl = (path: string) => `/new-year-assets/${path}`;

/** Position the whole SVG viewBox, including tabs, in the original photo space. */
export function pieceStyle(piece: PuzzlePiece) {
  const [x, y, width, height] = piece.viewBox;
  return {
    left: `${(x / manifest.image.width) * 100}%`,
    top: `${(y / manifest.image.height) * 100}%`,
    width: `${(width / manifest.image.width) * 100}%`,
    height: `${(height / manifest.image.height) * 100}%`,
  };
}

export function shuffledPieces() {
  // Fixed shuffle: the first render is identical on the server and browser.
  return [6, 0, 9, 3, 8, 5, 2, 11, 4, 10, 1, 7].map(
    (index) => manifest.puzzle.pieces[index],
  );
}
