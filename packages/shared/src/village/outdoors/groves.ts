import { inRows } from "../floorRows.js";
import type { SeededPick } from "../seededPick.js";
import { mostProps } from "../villageLimits.js";
import type { VillagePlan } from "../villagePlan.js";
import type { FreeGround } from "./freeGround.js";
import { GROVES, type Grove } from "./groveSorts.js";
import { MOSS } from "./moss.js";

/** Each quarter of a large village has groves of its own colour: from the north-west to the south-east. */
const QUARTERS: readonly (readonly [Grove, Grove])[] = [[GROVES.blossom, GROVES.oak], [GROVES.pine, GROVES.birch], [GROVES.birch, GROVES.maple], [GROVES.south, GROVES.oak], [GROVES.maple, GROVES.oak], [GROVES.blossom, GROVES.pine]];
/** A grove is wider than deep. It begins near the houses, where people see it. */
const GROVE_M = { width: { least: 14, most: 21 }, flat: 0.62, keep: 1.4, raster: 5 } as const;
/** Trees stand this close together, and step aside by up to `jitter`. */
const TREES_M = { x: 2.2, z: 2, jitter: 0.8, moss: 0.78 } as const, OWN_COLOUR = 0.72, LOW_SHARE = 0.35;
/** Moss grows only under this many trees. */
const THICK_FROM = 9;

type Spot = { x: number; z: number; free: number };
/** Fills the free ground of a map that has no space for a whole wood: dense groves with moss under them, and meadows between them. */
export function plantGroves(ground: FreeGround, plan: VillagePlan, pick: SeededPick, apartM: number): void {
  const { width, depth, map } = ground, away = ground.distances(), most = mostProps(!plan.detail.planted), spots: Spot[] = [];
  for (let z = -depth / 2 + GROVE_M.raster; z < depth / 2; z += GROVE_M.raster) for (let x = -width / 2 + GROVE_M.raster; x < width / 2; x += GROVE_M.raster) {
    const px = x + pick.between(-2, 2), pz = z + pick.between(-2, 2), free = away(px, pz);
    if (free > GROVE_M.width.least * GROVE_M.flat / 2 + GROVE_M.keep) spots.push({ x: px, z: pz, free });
  }
  const made: Spot[] = [], westEnd = Math.min(...plan.lots.map(({ area }) => area.x)), eastEnd = Math.max(...plan.lots.map(({ area }) => area.x)), northEnd = Math.min(...plan.lots.map(({ area }) => area.z)), southEnd = Math.max(...plan.lots.map(({ area }) => area.z));
  const third = (z: number) => Math.max(0, Math.min(2, Math.floor((3 * (z - northEnd)) / (southEnd - northEnd))));
  for (const spot of spots.sort((a, b) => a.free - b.free)) {
    if (map.props.length >= most) return;
    if (made.some((other) => Math.hypot(other.x - spot.x, (other.z - spot.z) / 0.8) < apartM)) continue;
    made.push(spot);
    const [own, other] = QUARTERS[third(spot.z) * 2 + (spot.x > (westEnd + eastEnd) / 2 ? 1 : 0)]!, wide = Math.min(pick.between(GROVE_M.width.least, GROVE_M.width.most), 2 * (spot.free - GROVE_M.keep) / GROVE_M.flat);
    plantGrove(ground, pick, spot, wide, pick.chance(OWN_COLOUR) ? own : other, made.length, most);
  }
}
function plantGrove(ground: FreeGround, pick: SeededPick, { x, z }: Spot, wide: number, { tall, low, old }: Grove, number: number, most: number): void {
  const { map, width, depth } = ground, deep = wide * GROVE_M.flat, moss = { x, z, width: wide * TREES_M.moss, depth: deep * TREES_M.moss };
  const before = map.props.length;
  if (old) ground.put(old, x, z);
  for (let dz = -deep / 2, row = 0; dz <= deep / 2; dz += TREES_M.z, row += 1) for (let dx = -wide / 2 + ((row % 2) * TREES_M.x) / 2; dx <= wide / 2; dx += TREES_M.x) {
    const off = Math.hypot(dx / (wide / 2), dz / (deep / 2)), px = x + dx + pick.between(-1, 1) * TREES_M.jitter, pz = z + dz + pick.between(-1, 1) * TREES_M.jitter;
    if (off > 1 || map.props.length >= most) continue;
    // Bushes and flowers grow around the trees.
    if (off > 0.8 && pick.chance(LOW_SHARE)) ground.put(pick.from(low), px, pz, 0, { crown: 0.9 }); else ground.put(pick.from(tall), px, pz, 0, { crown: 0.5 });
  }
  if (map.props.length - before >= THICK_FROM && Math.abs(x) + moss.width / 2 < width / 2 && Math.abs(z) + moss.depth / 2 < depth / 2) map.floor(`moss-${number}`, inRows(moss), MOSS, { shape: "round" });
}
