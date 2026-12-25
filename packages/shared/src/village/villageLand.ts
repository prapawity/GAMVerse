import type { Area } from "./mapPen.js";
import { between, LEVELS_M, onGrid, RIVER_STRIP_M, type VillageBridge, type VillageDraft, type VillageFrame, type VillageRiver } from "./villageMeasures.js";
import { STAIRS_M } from "./villageWays.js";

const RIVER_M = 2.6, RIVER_WINDING_M = 0.8, RIVER_STEP_M = { least: 0.45, most: 0.9 } as const, RIVER_PIECE_M = { least: 6, most: 11 } as const, OVERLAP_M = 0.5;
const CHANNEL_M = 2.5, SPRING_M = { width: 7, depth: 4.5, back: 4.25 } as const;
const BRIDGE_M = { wide: 3, small: 2 } as const, BRIDGE_ENDS_M = 0.3;
/** In the wood an edge swings back to the north by up to this much. */
const SWING_M = { least: 1.25, most: 3.75 } as const, TERRACE_BEYOND_M = 3;

/** The hill and the middle terrace. Their edges are straight where the village is and swing away where the wood begins. */
export function planTerraces(draft: VillageDraft, { pick, street, hillRows, hillEdge, riverEdge, flank, springX, west, east, top }: VillageFrame): void {
  const terrace = (rise: number, edge: number, from: number, to: number) => {
    const w = onGrid(from - TERRACE_BEYOND_M), e = onGrid(to + TERRACE_BEYOND_M), back = edge - SWING_M.most;
    draft.terraces.push({ area: between(west, east, top, back), rise });
    for (const [a, b] of [[west, w], [e, east]] as const) {
      const z = edge - onGrid(pick.between(SWING_M.least, SWING_M.most));
      if (b - a < 1) continue;
      if (z > back) draft.terraces.push({ area: between(a, b, back - 1, z), rise });
      draft.ledges.push({ x: (a + b) / 2, z, width: b - a, rise, walled: false });
    }
    draft.terraces.push({ area: between(w, e, top, edge), rise });
    draft.ledges.push({ x: (w + e) / 2, z: edge, width: e - w, rise, walled: true });
  };
  terrace(LEVELS_M.middle, riverEdge, Math.min(street.west, -flank), Math.max(street.east, springX));
  terrace(LEVELS_M.hill, hillEdge, Math.min(street.west, hillRows[0]?.west ?? 0), Math.max(street.east, hillRows[0]?.east ?? 0));
}

/** The river comes from a spring on the terrace, falls over its edge and runs west below the square. */
export function planRiver({ pick, riverRows, riverEdge, riverZ, walkZ, sideWay, flank, springX, west }: VillageFrame): VillageRiver {
  const x = onGrid(springX), channel = (north: number, south: number): Area => ({ x, z: (north + south) / 2, width: CHANNEL_M, depth: south - north });
  const bridges: VillageBridge[] = (riverRows.length ? [-1, 1] : [-1]).map((side) => ({ wide: side < 0, area: { x: onGrid(side * sideWay), z: riverZ, width: side < 0 ? BRIDGE_M.wide : BRIDGE_M.small, depth: RIVER_STRIP_M - 2 * BRIDGE_ENDS_M } }));
  const pools: Area[] = [{ x: Math.max(west + 6, -flank - 8.5), z: riverZ + 0.1, width: 9, depth: 5.2 }, { x, z: riverZ + 0.2, width: 7.5, depth: 5.2 }], runs: Area[] = [];
  for (let start = west, off = pick.between(-RIVER_WINDING_M, RIVER_WINDING_M); start < x;) {
    const end = Math.min(x, start + pick.between(RIVER_PIECE_M.least, RIVER_PIECE_M.most)), z = riverZ + off, step = pick.between(RIVER_STEP_M.least, RIVER_STEP_M.most);
    off += Math.abs(off + step) > RIVER_WINDING_M || (off - step > -RIVER_WINDING_M && pick.chance(0.5)) ? -step : step;
    runs.push(between(start - (start > west ? OVERLAP_M : 0), end, z - RIVER_M / 2, z + RIVER_M / 2));
    start = end;
  }
  return { walkZ, pools, runs, bridges, spring: { pool: { x, z: riverEdge - SPRING_M.back, width: SPRING_M.width, depth: SPRING_M.depth }, channel: channel(riverEdge - SPRING_M.back + 0.25, riverEdge), fall: channel(riverEdge, riverEdge + STAIRS_M), run: channel(riverEdge + STAIRS_M, riverZ) } };
}
