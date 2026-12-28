import { ART_VOXELS_PER_M as PX, standingLevel, type GroundHeight, type RoomLayoutFloor } from "@gammyverse/shared";
import { onScreenPixel } from "./map2dPixels";
import { MAP2D_VERTICAL_LIFT_RATIO, type Map2dPoint, type Map2dProjection } from "./map2dProjection";

// The ground is painted before everything that stands on it. So that a hill still hides whoever stands behind it, the
// part of the screen where the hill is seen is cut out while they are drawn. Everything here counts in art pixels.

/** A thing that stands on the ground: its middle and half of its size. `levelReachM`: it stands on the highest ground this near. */
export type StandingThing = Map2dPoint & { halfWidthM: number; halfDepthM: number; levelReachM?: number };
/** For each column from `left` on: the first row that is hidden, down to `bottom`. Infinity where nothing is. */
export type HiddenArea = { left: number; bottom: number; tops: number[] };
/** For each column from `left` on: the row where the hill begins and the height it has there. */
type Hill = { left: number; north: number; south: number; edge: Int32Array; level: Int32Array };

/** Lower ground hides nobody. */
const HIDING_RISE_PX = 0.25 * PX;
/** How far a picture, its shadow or its light reaches past the ground it stands on. */
const PICTURE_REACH_PX = 2.5 * PX;
const TALLEST_LIFT_PX = 1.5 * PX;
/** The front of a round hill is painted a little uneven, which moves its edge at the sides by up to this many rows. */
const ROUND_EDGE_SLACK_PX = 6;

function hillOf(floor: RoomLayoutFloor, heightAt: GroundHeight): Hill {
  const [left, right, north, south] = [floor.x - floor.width / 2, floor.x + floor.width / 2, floor.z - floor.depth / 2, floor.z + floor.depth / 2].map((metres) => Math.round(metres * PX)) as [number, number, number, number];
  const levelAt = (column: number, row: number) => Math.round(heightAt((left + column + 0.5) / PX, (row + 0.5) / PX) * PX);
  const edge = new Int32Array(right - left).fill(north);
  if (floor.shape === "round") edge.forEach((_, column) => {
    const across = ((column + 0.5) / edge.length) * 2 - 1, first = Math.ceil(north + ((south - north) / 2) * (1 - Math.sqrt(1 - across * across)) - 0.5);
    let row = first;
    while (row < first + ROUND_EDGE_SLACK_PX && levelAt(column, row) < floor.rise! * PX - HIDING_RISE_PX) row += 1;
    edge[column] = row;
  });
  return { left, north, south, edge, level: edge.map((row, column) => levelAt(column, row)) };
}

const hillsOfFloors = new WeakMap<readonly RoomLayoutFloor[], readonly Hill[]>();
function hillsOf(floors: readonly RoomLayoutFloor[], heightAt: GroundHeight): readonly Hill[] {
  let hills = hillsOfFloors.get(floors);
  if (!hills) hillsOfFloors.set(floors, (hills = floors.filter((floor) => (floor.rise ?? 0) * PX >= HIDING_RISE_PX).map((floor) => hillOf(floor, heightAt))));
  return hills;
}

/** What the hills of the map hide of a thing. */
export function hiddenAreas(floors: readonly RoomLayoutFloor[], heightAt: GroundHeight, thing: StandingThing): HiddenArea[] {
  const base = Math.round((thing.z + thing.halfDepthM) * PX), reach = thing.halfWidthM * PX + PICTURE_REACH_PX, middle = Math.floor(thing.x * PX);
  let ground: number | undefined;
  return hillsOf(floors, heightAt).flatMap(({ left, north, south, edge, level }): HiddenArea[] => {
    const from = Math.max(0, Math.floor(middle - left - reach)), to = Math.min(edge.length, Math.ceil(middle - left + reach));
    if (from >= to || base > south || base < north - TALLEST_LIFT_PX - PICTURE_REACH_PX || thing.z * PX > edge[Math.max(0, Math.min(edge.length - 1, middle - left))]!) return [];
    ground ??= (thing.levelReachM ? standingLevel(heightAt, thing, thing.levelReachM) : heightAt(thing.x, thing.z)) * PX;
    const tops = Array.from({ length: to - from }, (_, i) => (level[from + i]! - ground! < HIDING_RISE_PX ? Infinity : Math.max(edge[from + i]!, base) - Math.round(level[from + i]! * MAP2D_VERTICAL_LIFT_RATIO)));
    return tops.some(Number.isFinite) ? [{ left: left + from, bottom: south, tops }] : [];
  });
}

function cutOut(ctx: CanvasRenderingContext2D, p: Map2dProjection, { left, bottom, tops }: HiddenArea): void {
  const x = (column: number) => onScreenPixel(p, p.widthPx / 2 + ((left + column) / PX - p.center.x) * p.pxPerM), y = (row: number) => onScreenPixel(p, p.heightPx / 2 + (row / PX - p.center.z) * p.pxPerM);
  ctx.beginPath();
  ctx.rect(0, 0, p.widthPx, p.heightPx);
  for (let column = 0; column < tops.length;) {
    if (tops[column] === Infinity) { column += 1; continue; }
    ctx.moveTo(x(column), y(bottom));
    while (column < tops.length && tops[column] !== Infinity) {
      const top = tops[column]!;
      ctx.lineTo(x(column), y(top));
      while (tops[column] === top) column += 1;
      ctx.lineTo(x(column), y(top));
    }
    ctx.lineTo(x(column), y(bottom));
    ctx.closePath();
  }
  ctx.clip("evenodd");
}

type Draw<Args extends unknown[]> = (ctx: CanvasRenderingContext2D, p: Map2dProjection, ...args: Args) => void;
type Wrap = <Args extends unknown[]>(draw: Draw<Args>) => Draw<Args>;
const asItIs: Wrap = (draw) => draw;
/** What the hills hide of things that stay where they are, by the hills and then by the thing. */
const hiddenOfThings = new WeakMap<readonly RoomLayoutFloor[], WeakMap<object, HiddenArea[]>>();
/**
 * Tells for a thing how to draw it so that hills in front of it hide it. Costs nothing on a map without hills.
 * `fixed` is an object that stands for the thing as long as it does not move: then it is worked out only once.
 */
export function behindHills(p: Map2dProjection, floors: readonly RoomLayoutFloor[] | undefined): (thing: StandingThing, fixed?: object) => Wrap {
  const { heightAt } = p;
  if (!heightAt || !floors || !hillsOf(floors, heightAt).length) return () => asItIs;
  let known = hiddenOfThings.get(floors);
  if (!known) hiddenOfThings.set(floors, (known = new WeakMap()));
  return (thing, fixed) => {
    const areas = (fixed && known.get(fixed)) ?? hiddenAreas(floors, heightAt, thing);
    if (fixed) known.set(fixed, areas);
    if (!areas.length) return asItIs;
    return (draw) => (ctx, to, ...args) => {
      ctx.save();
      for (const area of areas) cutOut(ctx, to, area);
      draw(ctx, to, ...args);
      ctx.restore();
    };
  };
}
