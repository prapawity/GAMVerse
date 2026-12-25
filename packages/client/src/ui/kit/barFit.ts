/** Letters of the bar are never smaller than at the letter size "normal" (18 px). */
const SMALLEST_LETTERS = 1;

/**
 * How much smaller the bar is drawn so that it stays one line: 1 is its full size. With large letters it gives up size, but never below
 * the normal letters; what still does not fit then goes into a second line. gaps: the part of the needed room that keeps its size.
 */
export function barFit(room: number, needed: number, letters: number, gaps = 0): number {
  if (!(room > 0) || !(needed > room)) return 1;
  return Math.min(1, Math.max(SMALLEST_LETTERS / Math.max(letters, SMALLEST_LETTERS), (room - gaps) / (needed - gaps)));
}
