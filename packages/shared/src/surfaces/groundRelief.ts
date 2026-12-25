import { BULGE_PX, continues, depthInside, liftsOthers, MIDDLE_PX, reachesSouth, RIM_PX, RIM_RELIEF, riseAt, standRelief, type FloorPlan, type GroundPlan } from "./groundPlan.js";

/** A flat piece of ground; places in pixels from the north-west corner of the map, `level` in cubes. */
export type GroundTop = { left: number; right: number; top: number; bottom: number; level: number };
/** An upright side between two heights, at `at` and from `from` to `to` along the other axis. `floor` is the higher floor, -1 the ground of the map. */
export type GroundSideFace = { facing: "north" | "south" | "west" | "east"; at: number; from: number; to: number; low: number; high: number; floor: number };
export type GroundRelief = { tops: GroundTop[]; sides: GroundSideFace[] };

/** A stretch of one row of the map with one height. */
type Run = { from: number; to: number; level: number; floor: number };
const OUTSIDE: Run = { from: 0, to: 0, level: 0, floor: -1 };

/** Floors that change the height of the ground, by their number: also flat ones that cover a path or water. */
function shapingFloors(floors: readonly FloorPlan[]): Set<number> {
  const overlap = (a: FloorPlan, b: FloorPlan) => a.left < b.right && b.left < a.right && a.top < reachesSouth(b) && b.top < reachesSouth(a), sunken: FloorPlan[] = [];
  return new Set(floors.flatMap((floor, i) => {
    const shapes = floor.rise !== null || standRelief(floor) !== 0 || sunken.some((other) => overlap(floor, other));
    if (standRelief(floor) < 0) sunken.push(floor);
    return shapes ? [i] : [];
  }));
}
/** Rows from which on the heights may differ from those of the row before. */
function changingRows(floors: readonly FloorPlan[], depthPx: number): number[] {
  const rows = new Set([0, depthPx]), add = (from: number, to: number) => { for (let y = from; y <= to; y += 1) rows.add(y); };
  for (const floor of floors) {
    const end = reachesSouth(floor);
    if (floor.round || floor.edge === "shore") { add(floor.top, end); continue; }
    rows.add(floor.top);
    if (floor.bulges) add(floor.bottom, floor.bottom + BULGE_PX); else rows.add(floor.bottom);
    if (floor.steps === "north" || floor.steps === "south") for (let y = floor.top + 1; y < floor.bottom; y += 1) if (riseAt(floor, floor.left, y) !== riseAt(floor, floor.left, y - 1)) rows.add(y);
  }
  return [...rows].filter((y) => y >= 0 && y <= depthPx).sort((a, b) => a - b);
}

const isRim = (floors: readonly FloorPlan[], floor: FloorPlan, x: number, y: number, inside: number) => floor.edge === "shore" && inside < RIM_PX && !continues(floors, floor, x, y, MIDDLE_PX);

/** Wider than a rim and a bulge together. */
const FAR_INSIDE_PX = RIM_PX + BULGE_PX + 1;
/** Adds the columns where the height of this floor changes along row `y`. */
function addChanges(changes: Set<number>, floors: readonly FloorPlan[], floor: FloorPlan, y: number, widthPx: number): void {
  const left = Math.max(0, floor.left), right = Math.min(widthPx, floor.right);
  if (left >= right) return;
  changes.add(left); changes.add(right);
  const crooked = floor.round || floor.edge === "shore" || y >= floor.bottom, sideways = floor.steps === "west" || floor.steps === "east";
  if (!crooked && !sideways) return;
  let before = Number.NaN;
  for (let x = left; x < right; x += 1) {
    const inside = depthInside(floor, x, y), here = inside < 0 ? -999 : isRim(floors, floor, x, y, inside) ? 999 : sideways ? riseAt(floor, x, y) : 0;
    if (here !== before) changes.add(x);
    before = here;
    // Far inside nothing changes until the same distance from the other side.
    if (inside >= FAR_INSIDE_PX && !sideways) x = Math.max(x, floor.left + floor.right - 1 - x);
  }
}

/** Heights along row `y`, the same rule as `levelAt`. */
function runsAt(floors: readonly FloorPlan[], shaping: ReadonlySet<number>, y: number, widthPx: number): Run[] {
  const onRow = floors.flatMap((floor, index) => (y >= floor.top && y < reachesSouth(floor) && shaping.has(index) ? [{ floor, index }] : [])), changes = new Set([0, widthPx]), runs: Run[] = [];
  for (const { floor } of onRow) addChanges(changes, floors, floor, y, widthPx);
  const places = [...changes].sort((a, b) => a - b);
  for (let i = 0; i < places.length - 1; i += 1) {
    const x = places[i]!, to = places[i + 1]!;
    let level = 0, carried = 0, owner = -1;
    for (const { floor, index } of onRow) {
      const inside = depthInside(floor, x, y);
      if (inside < 0) continue;
      const base = floor.rise === null ? carried : riseAt(floor, x, y);
      level = base + (isRim(floors, floor, x, y, inside) ? RIM_RELIEF : standRelief(floor));
      owner = index;
      if (liftsOthers(floor)) carried = floor.rise === null ? base + standRelief(floor) : base;
    }
    const last = runs.at(-1);
    if (last && last.level === level && last.floor === owner) last.to = to; else runs.push({ from: x, to, level, floor: owner });
  }
  return runs;
}
const sameRuns = (a: readonly Run[], b: readonly Run[]) => a.length === b.length && a.every((run, i) => run.from === b[i]!.from && run.to === b[i]!.to && run.level === b[i]!.level && run.floor === b[i]!.floor);

/** The ground of a map as flat pieces and the upright sides between them, for the 3D view. Heights are those of `groundHeight`, and the bulging front of a hill belongs to the hill. */
export function groundRelief(plan: GroundPlan): GroundRelief {
  const { floors, widthPx, depthPx } = plan, tops: GroundTop[] = [], sides: GroundSideFace[] = [], shaping = shapingFloors(floors);
  if (!shaping.size) return { tops: [{ left: 0, right: widthPx, top: 0, bottom: depthPx, level: 0 }], sides };
  // Pieces of the band above that may go on downward: a round floor cuts the map into many thin bands.
  let openTops = new Map<string, GroundTop>(), openSides = new Map<string, GroundSideFace>();
  const finishBand = (runs: readonly Run[], top: number, bottom: number) => {
    const nextTops = new Map<string, GroundTop>(), nextSides = new Map<string, GroundSideFace>();
    const addTop = (left: number, right: number, level: number) => {
      const key = `${left}:${right}:${level}`, open = openTops.get(key);
      if (open) open.bottom = bottom; else tops.push({ left, right, top, bottom, level });
      nextTops.set(key, open ?? tops.at(-1)!);
    };
    const addSide = (facing: "east" | "west", at: number, low: number, high: number, floor: number) => {
      const key = `${facing}:${at}:${low}:${high}:${floor}`, open = openSides.get(key);
      if (open) open.to = bottom; else sides.push({ facing, at, from: top, to: bottom, low, high, floor });
      nextSides.set(key, open ?? sides.at(-1)!);
    };
    let left = 0;
    for (let i = 0; i <= runs.length; i += 1) {
      const west = runs[i - 1] ?? OUTSIDE, east = runs[i] ?? OUTSIDE, at = runs[i]?.from ?? widthPx;
      // Pieces of one height that belong to different floors look alike from above.
      if (i > 0 && (i === runs.length || west.level !== east.level)) { addTop(left, at, west.level); left = at; }
      if (west.level > east.level) addSide("east", at, east.level, west.level, west.floor);
      else if (east.level > west.level) addSide("west", at, west.level, east.level, east.floor);
    }
    openTops = nextTops; openSides = nextSides;
  };
  const betweenBands = (north: readonly Run[], south: readonly Run[], at: number) => {
    let open: GroundSideFace | null = null;
    for (let x = 0, n = 0, s = 0; x < widthPx;) {
      const a = north[n] ?? { ...OUTSIDE, to: widthPx }, b = south[s] ?? { ...OUTSIDE, to: widthPx }, to = Math.min(a.to, b.to);
      if (a.level !== b.level) {
        const facing = a.level > b.level ? "south" : "north", low = Math.min(a.level, b.level), high = Math.max(a.level, b.level), floor = a.level > b.level ? a.floor : b.floor;
        if (open && open.to === x && open.facing === facing && open.low === low && open.high === high && open.floor === floor) open.to = to;
        else sides.push((open = { facing, at, from: x, to, low, high, floor }));
      }
      if (a.to === to) n += 1;
      if (b.to === to) s += 1;
      x = to;
    }
  };

  let band: { runs: Run[]; top: number } = { runs: [], top: 0 };
  for (const y of changingRows(floors.filter((_, i) => shaping.has(i)), depthPx)) {
    const runs = y === depthPx ? [] : runsAt(floors, shaping, y, widthPx);
    if (y > 0 && sameRuns(band.runs, runs)) continue;
    if (y > 0) finishBand(band.runs, band.top, y);
    betweenBands(band.runs, runs, y);
    band = { runs, top: y };
  }
  return { tops, sides };
}
