import type { RoomLayout, RoomLayoutFloor } from "../roomLayout.js";
import { ART_VOXELS_PER_M } from "../voxelArt/artGrid.js";
import type { FloorBlocker } from "./floorBlockers.js";
import { floorLevels, liftsOthers, standRelief, treadAt, type FloorLevels } from "./groundPlan.js";
import { groundBudget, groundRows, isSpent, STEPS_PER_PIECE, type GroundPiece, type GroundRun } from "./groundRows.js";

/** People step up or down this much: a deck, a kerb, one step of a stairway. Anything higher needs steps. */
export const MAX_STEP_M = 0.3;
const MAX_STEP_CUBES = Math.round(MAX_STEP_M * ART_VOXELS_PER_M);
/** Heights are compared on this grid, on which maps place their floors. All places below are in its cells. */
const CELL_M = 0.25, THICKNESS_M = 0.1;
/** People may come this close to an edge, from above and from below. */
const EDGE_CLEARANCE_M = 0.16;

type Level = FloorLevels & GroundPiece & { floor: RoomLayoutFloor };
type LevelPiece = GroundPiece & { level: Level };
/** What one stands on: the raised floor that carries everything else there, and how many cubes the things on it add. */
type Footing = { base: Level | null; added: number };
type Line = { at: number; from: number; to: number };

/** The first cell whose middle lies beyond this place. */
const cellAt = (metres: number) => Math.ceil(metres / CELL_M - 0.5);
const levelOf = (floor: RoomLayoutFloor, layer: number): Level => ({
  ...floorLevels(floor), floor, layer,
  west: cellAt(floor.x - floor.width / 2), east: cellAt(floor.x + floor.width / 2), north: cellAt(floor.z - floor.depth / 2), south: cellAt(floor.z + floor.depth / 2),
});
const touch = (a: Level, b: Level) => a.west <= b.east && b.west <= a.east && a.north <= b.south && b.north <= a.south;

function piecesOf(level: Level): LevelPiece[] {
  const { floor, layer, west, east, north, south } = level;
  if (west >= east || north >= south) return [];
  if (floor.shape !== "round") return [{ level, layer, west, east, north, south }];
  return Array.from({ length: south - north }, (_, i): LevelPiece => {
    const row = north + i, off = ((row + 0.5) * CELL_M - floor.z) / (floor.depth / 2), half = (floor.width / 2) * Math.sqrt(Math.max(0, 1 - off * off));
    return { level, layer, west: cellAt(floor.x - half), east: cellAt(floor.x + half), north: row, south: row + 1 };
  }).filter((piece) => piece.west < piece.east);
}

function footing(stack: readonly LevelPiece[]): Footing {
  // Sunken floors count as level: asphalt lies lower, but its kerb is no higher for that. Water stops people by itself.
  let added = stack.length ? Math.max(0, standRelief(stack.at(-1)!.level)) : 0;
  for (let i = stack.length - 1; i >= 0; i -= 1) {
    const { level } = stack[i]!;
    if (level.rise !== null) return { base: level, added };
    if (i < stack.length - 1 && liftsOthers(level)) added += level.relief;
  }
  return { base: null, added };
}

function heightAt({ base, added }: Footing, x: number, z: number): number {
  if (!base?.steps) return added + (base?.rise ?? 0);
  const { west, east, north, south } = base;
  return added + treadAt(base, base.steps === "north" ? (south - z) / (south - north) : base.steps === "south" ? (z - north) / (south - north) : base.steps === "west" ? (east - x) / (east - west) : (x - west) / (east - west));
}
/** True when nobody gets from one to the other here. Both are measured on the line between them, so the treads of one flight of steps never stop people. */
const isClosed = (a: Footing, b: Footing, x: number, z: number) => Math.abs(heightAt(a, x, z) - heightAt(b, x, z)) > MAX_STEP_CUBES;
const climbsAlong = ({ base }: Footing, sides: readonly [string, string]) => Boolean(base?.steps && sides.includes(base.steps));

/** Edges between two heights that nobody can climb. Steps leave them open. */
export function levelBlockers(layout: Pick<RoomLayout, "ground" | "floors">, budget = groundBudget()): FloorBlocker[] {
  if (!layout.ground || !layout.floors?.some((floor) => floor.rise !== undefined)) return [];
  const all = layout.floors.map(levelOf), raised = all.filter(({ rise }) => rise !== null), pieces: LevelPiece[] = [];
  for (const level of all) {
    if (!raised.some((hill) => touch(hill, level))) continue;
    budget.steps -= (level.floor.shape === "round" ? level.south - level.north : 1) * STEPS_PER_PIECE;
    if (isSpent(budget)) return [];
    pieces.push(...piecesOf(level));
  }

  /** Closed lines from north to south and from west to east; the last piece on each line may go on. */
  const walls: Line[] = [], ledges: Line[] = [], lastWall = new Map<number, Line>(), lastLedge = new Map<number, Line>();
  const compare = (a: Footing, b: Footing, upright: boolean, at: number, from: number, to: number) => {
    // Flat ground is open everywhere, also beside a hill.
    if (!a.base && !b.base) return;
    // Along the side of a flight of steps the height changes from cell to cell.
    const sides = upright ? ["north", "south"] as const : ["east", "west"] as const, part = a.base !== b.base && (climbsAlong(a, sides) || climbsAlong(b, sides)) ? 1 : to - from;
    for (let start = from; start < to && !isSpent(budget); start += part) {
      const middle = start + part / 2, last = upright ? lastWall : lastLedge, line = last.get(at);
      budget.steps -= 1;
      if (!(upright ? isClosed(a, b, at, middle) : isClosed(a, b, middle, at))) continue;
      if (line?.to === start) { line.to = start + part; continue; }
      const added = { at, from: start, to: start + part };
      last.set(at, added);
      (upright ? walls : ledges).push(added);
      budget.blockers -= 1;
    }
  };
  let above: readonly GroundRun<Footing>[] = [{ west: -Infinity, east: Infinity, view: footing([]) }];
  groundRows(pieces, budget, footing, (north, south, runs) => {
    for (let i = 1; i < runs.length; i += 1) compare(runs[i - 1]!.view, runs[i]!.view, true, runs[i]!.west, north, south);
    for (let a = 0, b = 0; a < above.length && b < runs.length;) {
      const over = above[a]!, under = runs[b]!, to = Math.min(over.east, under.east);
      compare(over.view, under.view, false, north, Math.max(over.west, under.west), to);
      if (over.east === to) a += 1;
      if (under.east === to) b += 1;
    }
    above = runs;
  });
  const middle = ({ from, to }: Line) => ((from + to) / 2) * CELL_M, length = ({ from, to }: Line) => (to - from) * CELL_M;
  return [
    ...walls.map((line) => ({ x: line.at * CELL_M, z: middle(line), width: THICKNESS_M, depth: length(line), edgeClearanceM: EDGE_CLEARANCE_M })),
    ...ledges.map((line) => ({ x: middle(line), z: line.at * CELL_M, width: length(line), depth: THICKNESS_M, edgeClearanceM: EDGE_CLEARANCE_M })),
  ];
}
