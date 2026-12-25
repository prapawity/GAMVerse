import type { Area } from "./mapPen.js";
import type { SeededPick } from "./seededPick.js";
import type { VillageRow } from "./villageRows.js";

/** Largest team of the office form. */
export const MAX_TEAM_PEOPLE = 16;
/** One person's place in a team house. */
export const NOOK = { widthM: 3, depthM: 3.1 } as const;
export const TEAM_AISLE_M = 2.6, TEAM_CORNER_WIDTH_M = 5.2, SHARED_HOUSE_DEPTH_M = 9;
const ONE_ROW_PEOPLE = 3;
/** A wall on the south side of a place hides 2 m of the ground north of it on the 2D map; the rest shows a hedge beside the lane. */
export const VILLAGE_BEHIND_M = 2.8;
/** The garden that belongs to the design of a building, and how far buildings stand back behind it. */
export const VILLAGE_FRONT_M = 2.4;
/** Ways, and the ground kept for them, because they wind a little. */
export const STREET_M = 4.2, LANE_M = 2.6, TRAIL_M = 1.7, AVENUE_M = 3.2;
/** Heights: the river plain, the main street with the square, and the hill in the north. */
export const LEVELS_M = { river: 0, middle: 1, hill: 2 } as const;
export const RIVER_STRIP_M = 6.25;

/** garden: open ground beside the square. park: open ground between the houses of a row or at its end. */
export type VillageLot = { kind: "team" | "shared" | "square" | "garden" | "park"; index: number; row: number; area: Area; level: number; /** Middle of the way in front. */ laneZ: number };
/** street: the wide one through the middle. avenue: from north to south. lane: in front of a row. trail: a trodden path. */
export type VillageWay = { kind: "street" | "avenue" | "lane" | "trail"; area: Area };
/** A round place where ways cross. */
export type VillageCrossing = { x: number; z: number; size: number; main: boolean };
export type VillageSteps = { area: Area; from: number; rise: number };
/** The front of higher ground. `walled` parts have a dry stone wall, the others show bare earth. */
export type VillageLedge = { x: number; z: number; width: number; rise: number; walled: boolean };
export type VillageBridge = { area: Area; wide: boolean };
export type VillageRiver = { walkZ: number; pools: Area[]; runs: Area[]; spring: { pool: Area; channel: Area; fall: Area; run: Area }; bridges: VillageBridge[] };
/** Free ground beside the village: the view from the hill, a fire place at the river, small glades in the wood. */
export type VillageClearing = { kind: "view" | "fire" | "glade"; area: Area; laneZ: number };
export type VillagePlan = {
  width: number; depth: number; spawn: { x: number; z: number }; /** The paved ground around the arrival square. */ plaza: Area;
  lots: VillageLot[]; ways: VillageWay[]; crossings: VillageCrossing[]; terraces: { area: Area; rise: number }[]; ledges: VillageLedge[]; steps: VillageSteps[]; river: VillageRiver; clearings: VillageClearing[];
};
export type VillageNeeds = { teamCount: number; peoplePerTeam: number; /** Widths of the buildings with shared rooms, the most needed first. */ sharedWidths: readonly number[]; seed?: number };

/** Inner size of the house of a team. */
export function teamHouseSize(people: number): { width: number; depth: number; nookColumns: number; nookRows: 1 | 2 } {
  const nookRows = people <= ONE_ROW_PEOPLE ? 1 : 2, nookColumns = Math.ceil(people / nookRows);
  return { width: nookColumns * NOOK.widthM + TEAM_CORNER_WIDTH_M, depth: nookRows * NOOK.depthM + TEAM_AISLE_M, nookColumns, nookRows };
}

const GRID_M = 0.25;
/** Heights change only on this grid, on which people's steps are checked. */
export const onGrid = (value: number) => Math.round(value / GRID_M) * GRID_M;
export const between = (west: number, east: number, north: number, south: number): Area => ({ x: (west + east) / 2, z: (north + south) / 2, width: east - west, depth: south - north });

/** A row with its place from north to south. */
export type RowStrip = VillageRow & { level: number; front: number; laneZ: number };
/** The lines that all parts of the plan share. The main street lies at z = 0, the avenue at x = 0. */
export type VillageFrame = {
  pick: SeededPick; street: RowStrip; /** Rows on the hill, the nearest first. */ hillRows: RowStrip[]; /** Rows beyond the river. */ riverRows: RowStrip[];
  hillEdge: number; hilltop: number; squareTop: number; squareBottom: number; riverEdge: number; riverZ: number; walkZ: number; southEnd: number;
  /** Half of the square; the ways beside it; where the gardens beside it begin; the spring of the river. */
  half: number; sideWay: number; flank: number; springX: number;
  west: number; east: number; top: number; bottom: number;
};
/** The plan while it is made: a piece at a time, before it is moved to the middle of the map. */
export type VillageDraft = Omit<VillagePlan, "width" | "depth" | "river">;
