import type { Area } from "./mapPen.js";
import type { SeededPick } from "./seededPick.js";
import type { Detail } from "./villageDetail.js";
import type { SoftLine } from "./softLine.js";
import type { VillageBridge, VillageClearing, VillageCrossing, VillageLedge, VillageLot, VillageSteps, VillageWay } from "./villageMeasures.js";
import type { RowPlace, VillageRow } from "./villageRows.js";

/** Heights in metres: the river plain, the main street with the square, and the hill in the north. The hill leaves half a metre for mounds and stages below the greatest height of a map. */
export const LEVELS_M = { river: 0, middle: 0.75, hill: 1.5 } as const;
/** The height of the rows in the north. */
export const northLevel = ({ hill }: Detail): number => hill ? LEVELS_M.hill : LEVELS_M.river;
/** Stairs between two of these heights. */
export const STAIRS_M = 1.5;
/** A path on foot beside the river, and the stair, bridge and garland on the middle axis of the village. */
export const WALK_M = 2.2, AXIS_STAIR_M = 5.5, AXIS_BRIDGE_M = 4.2;
/** Green along the upper side of a terrace edge, and the green below it. */
export const EDGE_GREEN_M = 0.75, FOOT_GREEN_M = 1.3;
/** Small open places in a row: a glade with a scene, a green with an old tree, the end of a lane. */
export const GLADE_M = { least: 8, most: 12, depth: 7.5 } as const, GREEN_M = { width: 7.5, depth: 8 } as const, END_M = 4;

/** A building or garden in its row. `laneZ` is the middle of the way in front, `north` and `south` are its walls. */
export type PlacedLot = RowPlace & { laneZ: number; north: number; south: number };
/** A row with the way in front of its houses, which bends from house to house. */
export type RowStrip = Omit<VillageRow, "places"> & { level: number; places: PlacedLot[]; lane: SoftLine };
/** A way from west to east for people who place lamps, benches and flowers beside it. */
export type VillageLane = { kind: "street" | "lane" | "walk"; line: SoftLine; width: number; row: number };
/** Where a way ends: a small round place with a bench. `side` is -1 at a western end. */
export type VillageEnd = { x: number; z: number; side: -1 | 1 };
/** Small raised or free pieces of ground in the wood. */
export type VillageMound = { area: Area; rise: number };
/** A stretch of the terrace edge. */
export type VillageEdge = { line: SoftLine; rise: number };
/** A scene at the water: on the north bank, where the river makes room for it. */
export type RiverPlace = { x: number; /** The shore. */ z: number; width: number };
/** The river lies between its two shores. It comes from a spring on the terrace and leaves the map in the west. */
export type VillageRiver = {
  north: SoftLine; south: SoftLine; walkZ: number; bridges: VillageBridge[]; places: RiverPlace[];
  spring: { pool: Area; channel: Area; fall: Area; run: Area };
};
export type Clearing = Omit<VillageClearing, "kind"> & { kind: VillageClearing["kind"] | "green" };
export type VillagePlan = {
  width: number; depth: number; detail: Detail; spawn: { x: number; z: number }; /** The paved ground around the arrival square. */ plaza: Area;
  lots: VillageLot[]; ways: (VillageWay & { round?: boolean })[]; lanes: VillageLane[]; ends: VillageEnd[]; /** Where a trail ends between two houses. */ courts: { x: number; z: number }[]; crossings: VillageCrossing[];
  terraces: { area: Area; rise: number }[]; ledges: VillageLedge[]; mounds: VillageMound[]; steps: VillageSteps[]; river: VillageRiver; clearings: Clearing[];
};
/** The lines that all parts of the plan share. The main street lies at z = 0, the avenue at x = 0. */
export type VillageFrame = {
  pick: SeededPick; detail: Detail; strips: RowStrip[]; street: RowStrip; /** Rows on the hill, the nearest first. */ hillRows: RowStrip[]; /** Rows beyond the river. */ riverRows: RowStrip[];
  /** Edges of the hill and of the middle terrace. */
  hillEdge: SoftLine; riverEdge: SoftLine; river: Omit<VillageRiver, "spring" | "bridges">; walk: SoftLine;
  /** North end of the avenue; the end of all ways in the south. */
  hilltop: number; southEnd: number; squareTop: number; squareBottom: number;
  /** Half of the square; where the gardens beside it begin; the spring of the river. */
  half: number; flank: number; springX: number; gardens: Area[];
  west: number; east: number; top: number; bottom: number;
};
/** The plan while it is made: a piece at a time, before it is moved to the middle of the map. */
export type VillageDraft = Omit<VillagePlan, "width" | "depth" | "detail" | "river">;
