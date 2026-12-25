import type { Area, FloorLook, MapPen } from "../mapPen.js";
import type { RoomLayoutFloor } from "../../roomLayout.js";
import { lineAt } from "../softLine.js";
import { gardenGround } from "../villageEdges.js";
import { between, LANE_M, STREET_M, type VillagePlan } from "../villagePlan.js";
import { EARTH, PAVING } from "./groundWork.js";

/** Looks of the paths inside gardens. */
const PATHS: ReadonlySet<string> = new Set(["paving", "gravel", "sand", "cobbles", "slabs", "tiles", "brick"]);
/** A path that ends this near to the edge of its garden is meant to go on; so far away may the next way lie. */
const AT_EDGE_M = 0.5, REACH_M = { lane: 7.5, trail: 3.6 } as const, INTO_WAY_M = 0.1, MOST_PATH_M = 4, ENTRANCE_M = 2, ENTRANCE_IN_M = 2.4, DOORSTEP_M = 0.15;
/** A saved map keeps no floor thinner than 0.25 m. A shorter gap is closed by a piece that begins inside the garden, on the path of the same look. */
const LEAST_PIECE_M = 0.3;

type Edges = { west: number; east: number; north: number; south: number };
const edges = ({ x, z, width, depth }: Area): Edges => ({ west: x - width / 2, east: x + width / 2, north: z - depth / 2, south: z + depth / 2 });

/** From the end of a path to a way beyond it, as the lower and the higher coordinate. */
const stretch = (end: number, to: number, side: -1 | 1): readonly [low: number, high: number] => { const from = side * Math.min(side * end, side * to - LEAST_PIECE_M); return [Math.min(from, to), Math.max(from, to)]; };

/** The nearest lane or street north (-1) or south (1) of a place: the z of its near side. */
function laneFrom({ lanes, ledges }: VillagePlan, x: number, z: number, side: -1 | 1): number | null {
  const near = lanes.flatMap(({ line, width }) => x < line[0]!.x || x > line.at(-1)!.x ? [] : [lineAt(line, x) - side * width / 2]).filter((edge) => (edge - z) * side > -AT_EDGE_M && (edge - z) * side < REACH_M.lane), nearest = near.length ? near.reduce((a, b) => (a - b) * side < 0 ? a : b) : null;
  // No path leads over the edge of a terrace, and so none through the river below it.
  return nearest === null || ledges.some((ledge) => Math.abs(ledge.x - x) <= ledge.width / 2 && (ledge.z - z) * side > -AT_EDGE_M && (nearest - ledge.z) * side > 0) ? null : nearest;
}
/** The nearest trail, avenue or square west (-1) or east (1) of a place: the x of its near side. */
function trailFrom({ ways, plaza }: VillagePlan, x: number, z: number, side: -1 | 1): number | null {
  const near = [plaza, ...ways.filter(({ kind }) => kind === "trail" || kind === "avenue").map(({ area }) => area)].flatMap((area) => Math.abs(z - area.z) > area.depth / 2 - 0.6 ? [] : [area.x - side * area.width / 2]).filter((edge) => (edge - x) * side > -AT_EDGE_M && (edge - x) * side < REACH_M.trail);
  return near.length ? near.reduce((a, b) => (a - b) * side < 0 ? a : b) : null;
}

/** Leads the paths of every garden on to the next lane or trail. A path never lies on the way itself, where it would look like a missing stone. A garden without such a path gets an entrance from its lane, paved beside the street. Gives the new pieces of way. */
export function joinGardens(map: MapPen, plan: VillagePlan): Area[] {
  const added: Area[] = [], lay = (area: Area, look: FloorLook) => { map.floor(`garden-way-${added.length + 1}`, area, look); added.push(area); };
  for (const lot of plan.lots) {
    if (lot.kind !== "garden" && lot.kind !== "park" && lot.kind !== "square") continue;
    const ground = gardenGround(lot), own = edges(ground), paths = map.floors.filter((floor) => floor.shape !== "round" && PATHS.has(floor.look) && !floor.id.startsWith("ground-") && Math.abs(floor.x - ground.x) <= ground.width / 2 && Math.abs(floor.z - ground.z) <= ground.depth / 2);
    const lookOf = ({ look, color }: RoomLayoutFloor): FloorLook => color ? [look, color] : [look];
    let doors = 0;
    for (const path of paths) {
      const { west, east, north, south } = edges(path);
      for (const side of [-1, 1] as const) {
        const end = side < 0 ? north : south, atEdge = Math.abs(end - (side < 0 ? own.north : own.south)) < AT_EDGE_M, way = atEdge && path.width <= MOST_PATH_M ? laneFrom(plan, path.x, end, side) : null;
        // A paved court beside the way needs no other entrance, only a doorstep that closes the gap.
        const step = atEdge && path.width > MOST_PATH_M ? laneFrom(plan, path.x, end, side) : null;
        if (step !== null) { doors += 1; const to = step + side * DOORSTEP_M; if ((to - end) * side > 0) lay(between(path.x - ENTRANCE_M, path.x + ENTRANCE_M, ...stretch(end, to, side)), lookOf(path)); }
        if (way !== null) { doors += 1; const to = way + side * INTO_WAY_M; if ((to - end) * side > 0.05) lay(between(west, east, ...stretch(end, to, side)), lookOf(path)); }
        const tip = side < 0 ? west : east, atSide = Math.abs(tip - (side < 0 ? own.west : own.east)) < AT_EDGE_M, trail = atSide && path.depth <= MOST_PATH_M ? trailFrom(plan, tip, path.z, side) : null;
        if (trail !== null) { const to = trail + side * INTO_WAY_M; if ((to - tip) * side > 0.05) lay(between(...stretch(tip, to, side), north, south), lookOf(path)); }
      }
    }
    if (doors || lot.kind === "square") continue;
    const side = lot.kind === "garden" ? -1 : 1, border = side < 0 ? own.north : own.south, inside = border - side * ENTRANCE_IN_M, way = lot.laneZ - side * ((lot.kind === "garden" ? STREET_M : LANE_M) / 2 - INTO_WAY_M);
    // A lane may end before the middle of the garden.
    const lane = plan.lanes.filter(({ line }) => line[0]!.x < own.east && line.at(-1)!.x > own.west && Math.abs(lineAt(line, ground.x) - lot.laneZ) < LANE_M)[0]?.line, x = lane ? Math.max(own.west + ENTRANCE_M, Math.min(own.east - ENTRANCE_M, Math.max(lane[0]!.x + ENTRANCE_M / 2, Math.min(lane.at(-1)!.x - ENTRANCE_M / 2, ground.x)))) : ground.x;
    lay(between(x - ENTRANCE_M / 2, x + ENTRANCE_M / 2, Math.min(inside, way), Math.max(inside, way)), lot.kind === "garden" ? PAVING : EARTH);
  }
  return added;
}
