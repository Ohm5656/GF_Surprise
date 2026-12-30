/** A stable speaking rhythm: quick runs within words, breaths between phrases. */
export function createLetterWriting(text: string, baseMs: number, phrases: string[] = []) {
  const letters = typeof Intl.Segmenter === "function"
    ? Array.from(new Intl.Segmenter("th", { granularity: "grapheme" }).segment(text), part => part.segment)
    : Array.from(text);
  const wordEnds = new Set<number>();
  if (typeof Intl.Segmenter === "function") {
    for (const word of new Intl.Segmenter("th", { granularity: "word" }).segment(text)) {
      if (word.isWordLike) wordEnds.add(word.index + word.segment.length);
    }
  }
  const phraseEnds = new Set<number>();
  let phraseOffset = 0;
  for (const phrase of phrases.slice(0, -1)) {
    phraseOffset += phrase.length;
    phraseEnds.add(phraseOffset);
    phraseOffset += 1; // The space joining the next phrase.
  }
  let time = 0, offset = 0;
  const at = letters.map((letter, index) => {
    const cadence = .94 + .18 * Math.sin(index * .21) + .09 * Math.sin(index * .67);
    let delay = baseMs * cadence;
    if (wordEnds.has(offset)) delay += 16;
    if (/\s/u.test(letter)) delay += 100;
    if (/[,.!?…]/u.test(letters[index - 1] ?? "")) delay += 180;
    if (phraseEnds.has(offset)) delay += 360;
    if (letter.includes("❤")) delay += 280;
    time += delay; offset += letter.length;
    return time;
  });
  return { letters, at };
}

export function visibleLetterCount(at: number[], elapsed: number) {
  let low = 0, high = at.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (at[middle] <= elapsed) low = middle + 1;
    else high = middle;
  }
  return low;
}
