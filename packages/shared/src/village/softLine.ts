/** A line across the village from west to east. It lies level between two points with the same z and bends softly between others. */
export type SoftLine = readonly { x: number; z: number }[];
/** A stretch where a line has to lie level: in front of a house, at stairs, at a bridge. */
export type Level = { west: number; east: number; z: number };

const softly = (share: number) => share * share * (3 - 2 * share);
/** Lines are compared in steps of this length. */
const SAMPLE_M = 0.5;

/** z of the line at x. Beyond its ends it goes on level. */
export function lineAt(line: SoftLine, x: number): number {
  const next = line.findIndex((point) => point.x >= x), after = line[next], before = line[next - 1];
  if (!after) return line.at(-1)!.z;
  if (!before || after.z === before.z) return after.z;
  return before.z + (after.z - before.z) * softly((x - before.x) / (after.x - before.x));
}
/** The most northern and the most southern z of the line between two places. */
export function lineBetween(line: SoftLine, west: number, east: number): { north: number; south: number } {
  let north = lineAt(line, east), south = north;
  for (let x = west; x < east; x += SAMPLE_M) { const z = lineAt(line, x); north = Math.min(north, z); south = Math.max(south, z); }
  return { north, south };
}
/** A line through level stretches, which may come in any order but must not overlap. */
export const lineThrough = (levels: readonly Level[]): SoftLine => [...levels].sort((a, b) => a.west - b.west).flatMap(({ west, east, z }) => east > west ? [{ x: west, z }, { x: east, z }] : [{ x: west, z }]);
/** The part of a line between two places; it reaches exactly from the one to the other. */
export const lineFrom = (line: SoftLine, west: number, east: number): SoftLine => [{ x: west, z: lineAt(line, west) }, ...line.filter(({ x }) => x > west && x < east), { x: east, z: lineAt(line, east) }];
/** Keeps neighbours at most `most` apart by moving the ones in the way toward `side` (-1 north, 1 south). */
export function calmed(values: readonly number[], most: number, side: -1 | 1): number[] {
  const calm = [...values], farther = side < 0 ? Math.min : Math.max;
  for (let i = 1; i < calm.length; i += 1) calm[i] = farther(calm[i]!, calm[i - 1]! - side * most);
  for (let i = calm.length - 2; i >= 0; i -= 1) calm[i] = farther(calm[i]!, calm[i + 1]! - side * most);
  return calm;
}
