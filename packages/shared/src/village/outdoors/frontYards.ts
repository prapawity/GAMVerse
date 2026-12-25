import { artModelDef } from "../../artLibrary/index.js";
import type { SeededPick } from "../seededPick.js";
import { lineBetween } from "../softLine.js";
import { between, LANE_M, STREET_M, VILLAGE_FRONT_M, type VillageLot, type VillagePlan } from "../villagePlan.js";
import { FreeGround, OPEN, TAKEN } from "./freeGround.js";
import { lineUp, SHORTEST_LINE_M } from "./lineUp.js";

/** A house that stands back from its lane has a deeper garden: an edge beside the lane and, when there is room, a bed of one colour behind it. Everything is low, so that one sees the house. */
type Yard = { edge: readonly string[]; bed: string };
const YARDS: readonly Yard[] = [
  { edge: ["gv-hedge-low-straight-green"], bed: "gv-flowers-tulips-red" }, { edge: ["gv-fence-picket-straight-white"], bed: "gv-flowers-daisies-yellow" }, { edge: ["gv-hedge-low-straight-white-flowers"], bed: "gv-flowers-lavender" },
  { edge: ["gv-fence-rail-straight-honey"], bed: "gv-flowers-marigolds-orange" }, { edge: ["gv-hedge-low-straight-deep"], bed: "gv-flowers-roses-pink" }, { edge: ["gv-fence-bamboo-straight"], bed: "gv-flowers-tulips-white" }, { edge: ["gv-hedge-low-straight-pink-flowers"], bed: "gv-flowers-daisies-white" },
];
const EDGE_FROM_M = 0.55, BED_FROM_M = 1.5, EDGE_IN_M = 0.36, BED_IN_M = 1.15, CORNER_M = 0.4, HOUSE_WALL_M = 0.2, GATE_M = 1.7;
const MAILBOXES = ["gv-mailbox-coral", "gv-mailbox-teal", "gv-mailbox-mustard", "gv-mailbox-white"] as const, MAILBOX_ASIDE_M = [1.55, -1.55] as const, MAY_COVER = 0.45;

/** The door of a building, and whose it is. */
export type FrontDoor = { x: number; laneZ: number; lot: VillageLot["area"]; team: boolean };

export function dressFrontYards(ground: FreeGround, { lots, lanes }: VillagePlan, pick: SeededPick): void {
  const yards = pick.shuffled(YARDS), seats = ground.map.props.filter(({ asset, elevation }) => !elevation && artModelDef(asset)?.seat !== undefined);
  lots.filter(({ kind }) => kind === "team" || kind === "shared").sort((a, b) => a.row - b.row || a.area.x - b.area.x).forEach(({ area: { x, z, width, depth }, row, kind }, i) => {
    const west = x - width / 2, east = x + width / 2, lane = lanes.find((way) => way.row === row && way.kind === (row ? "lane" : "street"));
    if (!lane) return;
    const garden = z + depth / 2 + HOUSE_WALL_M + VILLAGE_FRONT_M, edge = lineBetween(lane.line, west + 1, east - 1).north - (row ? LANE_M : STREET_M) / 2, free = edge - garden, yard = yards[i % yards.length]!;
    // Behind some hedges people sit in the garden: there the edge stays open.
    for (const seat of seats) if (seat.x > west && seat.x < east && seat.z > z + depth / 2 && seat.z < edge) ground.mark(between(seat.x - GATE_M / 2, seat.x + GATE_M / 2, garden, edge), OPEN);
    if (free > EDGE_FROM_M && (kind === "team" || row !== 0)) lineUp(ground, yard.edge, 0, west + CORNER_M, east - CORNER_M, edge - EDGE_IN_M, 1, SHORTEST_LINE_M);
    if (free > BED_FROM_M) lineUp(ground, [yard.bed], 0.05, west + CORNER_M, east - CORNER_M, edge - BED_IN_M, 1, SHORTEST_LINE_M);
  });
}
/** What grows at one corner of a house, beside the gap to its neighbour: one full group instead of many single things. From the corner outward and to the south. */
type Bush = readonly [asset: string, dx: number, dz: number];
const GROUPS: readonly (readonly Bush[])[] = [
  [["gv-bush-hydrangea-blue", 0, 0], ["gv-bush-round-deep", 1.2, -0.35], ["gv-flowers-daisies-white", -0.15, 1], ["gv-flowers-lavender", 1.15, 0.8], ["gv-rocks-small", 2.2, 0.35], ["gv-flowers-daisies-white", 0.6, 1.7]],
  [["gv-bush-flowers-pink", 0, 0], ["gv-bush-wide-green", 1.5, -0.3], ["gv-flowers-roses-pink", 0.05, 1], ["gv-flowers-tulips-white", 1.4, 0.8], ["gv-rocks-small", 2.5, 0.5], ["gv-flowers-roses-pink", 0.8, 1.7]],
  [["gv-bush-berries-red", 0, 0], ["gv-bush-round-gold", 1.3, -0.3], ["gv-flowers-marigolds-orange", 0, 1], ["gv-flowers-daisies-yellow", 1.3, 0.85], ["gv-rocks-small", 2.3, 0.3], ["gv-flowers-marigolds-orange", 0.75, 1.7]],
  [["gv-bush-hydrangea-violet", 0, 0], ["gv-bush-round-spring", 1.2, -0.3], ["gv-flowers-lavender", 0, 1], ["gv-flowers-tulips-yellow", 1.25, 0.8], ["gv-rocks-small", 2.3, 0.4], ["gv-flowers-lavender", 0.7, 1.7]],
];
const GROUP_LEAST = 4, GROUP_AT_M = { aside: 0.9, south: 0.4 } as const;
/** One group at a corner of every house. Where fewer than GROUP_LEAST of its things find space nothing grows: a single flower looks lost. */
export function plantCorners(ground: FreeGround, { lots }: VillagePlan, pick: SeededPick): void {
  const groups = pick.shuffled(GROUPS);
  lots.filter(({ kind }) => kind === "team" || kind === "shared").sort((a, b) => a.row - b.row || a.area.x - b.area.x).forEach(({ area }, i) => {
    const group = groups[i % groups.length]!, first = pick.chance(0.5) ? 1 : -1;
    for (const side of [first, -first]) for (const south of [0, -2.4, -5]) {
      const spots = group.map(([asset, dx, dz]) => [asset, area.x + side * (area.width / 2 + GROUP_AT_M.aside + dx), area.z + area.depth / 2 + GROUP_AT_M.south + south + dz] as const), free = spots.filter(([asset, x, z]) => ground.fits(asset, x, z, 0, { hides: 0.5 }));
      if (free.length < GROUP_LEAST) continue;
      for (const [asset, x, z] of free) ground.put(asset, x, z, 0, { hides: 0.5 });
      return;
    }
  });
}
/** A mailbox directly beside the way of every house, unless its garden has one or it would stand in front of something. */
export function dressDoors(ground: FreeGround, doors: readonly FrontDoor[]): void {
  const { props } = ground.map, own = props.filter(({ asset }) => asset.startsWith("gv-mailbox"));
  doors.forEach(({ x, laneZ, lot, team }, i) => {
    if (!team || own.some((box) => Math.abs(box.x - lot.x) < lot.width / 2 + 0.5 && box.z > lot.z && box.z < laneZ)) return;
    for (const dx of MAILBOX_ASIDE_M) if (ground.put(MAILBOXES[i % MAILBOXES.length]!, x + dx, laneZ - LANE_M / 2 - 0.2, 0, { hides: MAY_COVER, over: TAKEN | OPEN })) return;
  });
}
