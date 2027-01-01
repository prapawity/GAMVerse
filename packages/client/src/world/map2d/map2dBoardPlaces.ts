import type { WallPiece } from "@gammyverse/shared";
import { nameRectsOverlap, type NameRect } from "../people/nameLayout";

// Where the boards with the names of houses hang: on which stretch of the far wall, and how they make way for each other.

export type Stretch = { from: number; to: number };
/** The far side of a house: its pieces of wall, and where something inside rises above them. `middle` is the middle of the house. */
export type FarSide = { walls: readonly WallPiece[]; tall: readonly Stretch[]; middle: number };
type Row = Stretch & { wall: WallPiece };
/** The middle of a board on the map, and how far it may move to both sides without covering more. */
export type BoardPlace = { wall: WallPiece; x: number; least: number; most: number };

/** Pieces of wall that are this close to each other are one wall. Pieces of the same wall are parted only by a doorway. */
const TOUCH_M = 0.3, SAME_LINE_M = 0.05;

/** The straight walls of a far side, the farthest one first. A wall ends where an alcove begins. */
function rowsOf(walls: readonly WallPiece[]): Row[] {
  const rows: (Row & { last: WallPiece })[] = [];
  for (const wall of [...walls].sort((a, b) => (Math.abs(a.z - b.z) > SAME_LINE_M ? a.z - b.z : a.x - b.x))) {
    const from = wall.x - wall.length / 2, to = wall.x + wall.length / 2, row = rows.at(-1);
    if (row && Math.abs(row.last.z - wall.z) <= SAME_LINE_M && (row.last.wallId === wall.wallId || from - row.to <= TOUCH_M)) { row.to = Math.max(row.to, to); row.last = wall; } else rows.push({ wall, from, to, last: wall });
  }
  return rows;
}

/** As near to the middle of the house as an alcove and tall things allow. */
export function boardPlace({ walls, tall, middle }: FarSide, widthM: number): BoardPlace {
  const rows = rowsOf(walls), half = widthM / 2, far = rows[0]!;
  const free = tall.reduce<Row[]>((rest, thing) => rest.flatMap((part) => (thing.to <= part.from || thing.from >= part.to ? [part] : [{ ...part, to: thing.from }, { ...part, from: thing.to }])), rows);
  const within = (wall: WallPiece, least: number, most: number): BoardPlace => ({ wall, least, most, x: Math.max(least, Math.min(most, middle)) });
  const fitting = (parts: readonly Row[]) => parts.filter(({ from, to }) => to - from >= widthM).map(({ wall, from, to }) => within(wall, from + half, to - half));
  // Beside the farthest wall is only open ground, so a board that is wider than that wall may reach past its ends.
  const past = far.to - far.from < widthM ? [within(far.wall, far.to - half, far.from + half)] : [], coversTall = tall.some(({ from, to }) => to > far.from && from < far.to);
  const nearest = (places: BoardPlace[]) => places.sort((a, b) => Math.abs(a.x - middle) - Math.abs(b.x - middle))[0];
  return nearest([...fitting(free), ...(coversTall ? [] : past)]) ?? nearest(fitting(rows)) ?? past[0]!;
}

/** One way to write a name: how large the board is then, and how far it may move sideways, in pixels. */
export type BoardChoice = NameRect & { leastPx: number; mostPx: number };
const GAP_PX = 4;

/**
 * Takes for each board the first of its choices that touches no other board, moved aside as little as possible. Those who come first choose first.
 * Where there is no room at all a board that is `needed` stays where it is, and any other is left out.
 */
export function placeBoards<Choice extends BoardChoice>(boards: readonly { choices: readonly Choice[]; needed: boolean }[], screenWidthPx: number): Choice[] {
  const placed: Choice[] = [];
  /** The free spot nearest to `wantedPx` where this board may be, or undefined. */
  const spotNear = (board: BoardChoice, wantedPx: number, self?: BoardChoice): number | undefined => {
    // Most signs already fit. Avoid constructing and sorting every neighbouring
    // position on every frame, especially for large offices with many rows.
    const probe = { ...board };
    const fits = (leftPx: number) => {
      if (leftPx < board.leastPx || leftPx > board.mostPx) return false;
      probe.leftPx = leftPx;
      for (const other of placed) {
        if (other !== self && nameRectsOverlap(probe, other, GAP_PX)) return false;
      }
      return true;
    };
    if (fits(wantedPx)) return wantedPx;
    let closest: number | undefined, distance = Infinity;
    const consider = (leftPx: number) => {
      const delta = Math.abs(leftPx - wantedPx);
      if (delta < distance && fits(leftPx)) { closest = leftPx; distance = delta; }
    };
    for (const other of placed) {
      if (other === self) continue;
      consider(other.leftPx - GAP_PX - board.widthPx);
      consider(other.leftPx + other.widthPx + GAP_PX);
    }
    return closest;
  };
  for (const { choices, needed } of boards) {
    let found: Choice | undefined;
    for (const choice of choices) {
      const leftPx = spotNear(choice, choice.leftPx);
      if (leftPx !== undefined) { found = { ...choice, leftPx }; break; }
    }
    if (!found && needed) found = choices.at(-1);
    if (found) placed.push(found);
  }
  // A board that the edge of the screen would cut moves in as far as it may.
  placed.forEach((board, i) => {
    const inside = Math.max(0, Math.min(screenWidthPx - board.widthPx, board.leftPx)), wantedPx = Math.max(board.leastPx, Math.min(board.mostPx, inside));
    if (wantedPx === board.leftPx) return;
    const leftPx = spotNear(board, wantedPx, board);
    if (leftPx !== undefined && Math.abs(leftPx - wantedPx) < Math.abs(board.leftPx - wantedPx)) placed[i] = { ...board, leftPx };
  });
  return placed;
}
