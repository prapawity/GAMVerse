import type { RoomLayout } from "../roomLayout.js";
import { ART_VOXELS_PER_M } from "../voxelArt/artGrid.js";
import { levelAt, planGround } from "./groundPlan.js";
import type { FloorBlocker } from "./floorBlockers.js";

/** People step up or down this much: a deck, a kerb, one step of a stairway. Anything higher needs steps. */
export const MAX_STEP_M = 0.3;
/** Heights are compared on this grid, on which maps place their floors. */
const CELL_M = 0.25, THICKNESS_M = 0.1;
const CELL_PX = CELL_M * ART_VOXELS_PER_M, MAX_STEP_CUBES = MAX_STEP_M * ART_VOXELS_PER_M;
/** People may come this close to an edge, from above and from below. */
const EDGE_CLEARANCE_M = 0.16;

type Line = { fixed: number; from: number; to: number };
/** Joins neighbouring edges of one line into long pieces. */
function runs(edges: ReadonlyMap<number, readonly number[]>): Line[] {
  return [...edges].flatMap(([fixed, cells]) => {
    const lines: Line[] = [];
    for (const cell of [...cells].sort((a, b) => a - b)) { const last = lines.at(-1); if (last && last.to === cell) last.to = cell + 1; else lines.push({ fixed, from: cell, to: cell + 1 }); }
    return lines;
  });
}

/** Edges between two heights that nobody can climb. Steps leave them open. */
export function levelBlockers(layout: Pick<RoomLayout, "dimensions" | "ground" | "floors">): FloorBlocker[] {
  if (!layout.ground || !layout.floors?.some((floor) => floor.rise !== undefined)) return [];
  const { floors, widthPx, depthPx } = planGround({ ...layout, walls: [], doors: [] }), walls = new Map<number, Set<number>>(), ledges = new Map<number, Set<number>>();
  // The wave along the front of a hill is only painted; people meet a straight edge.
  const straight = floors.map((floor) => ({ ...floor, bulges: false })), column = (px: number) => (px - widthPx / 2) / CELL_PX, row = (px: number) => (px - depthPx / 2) / CELL_PX;
  const add = (edges: Map<number, Set<number>>, fixed: number, cell: number) => { const cells = edges.get(fixed); if (cells) cells.add(cell); else edges.set(fixed, new Set([cell])); };
  for (const floor of straight) {
    if (floor.rise === null) continue;
    const near = straight.filter((other) => other.left <= floor.right + CELL_PX && other.right >= floor.left - CELL_PX && other.top <= floor.bottom + CELL_PX && other.bottom >= floor.top - CELL_PX);
    const west = Math.floor(column(floor.left)) - 1, east = Math.ceil(column(floor.right)), north = Math.floor(row(floor.top)) - 1, south = Math.ceil(row(floor.bottom)), across = east - west + 1;
    const level = Array.from({ length: across * (south - north + 1) }, (_, i) => levelAt(near, Math.floor(((i % across) + west + 0.5) * CELL_PX + widthPx / 2), Math.floor((Math.floor(i / across) + north + 0.5) * CELL_PX + depthPx / 2)));
    for (let i = 0; i < level.length; i += 1) {
      const cellColumn = (i % across) + west, cellRow = Math.floor(i / across) + north;
      if (cellColumn < east && Math.abs(level[i]! - level[i + 1]!) > MAX_STEP_CUBES) add(walls, cellColumn + 1, cellRow);
      if (cellRow < south && Math.abs(level[i]! - level[i + across]!) > MAX_STEP_CUBES) add(ledges, cellRow + 1, cellColumn);
    }
  }
  const lines = (edges: Map<number, Set<number>>) => runs(new Map([...edges].map(([fixed, cells]) => [fixed, [...cells]])));
  return [
    ...lines(walls).map(({ fixed, from, to }) => ({ x: fixed * CELL_M, z: ((from + to) / 2) * CELL_M, width: THICKNESS_M, depth: (to - from) * CELL_M, playerClearanceRadius: EDGE_CLEARANCE_M })),
    ...lines(ledges).map(({ fixed, from, to }) => ({ x: ((from + to) / 2) * CELL_M, z: fixed * CELL_M, width: (to - from) * CELL_M, depth: THICKNESS_M, playerClearanceRadius: EDGE_CLEARANCE_M })),
  ];
}
