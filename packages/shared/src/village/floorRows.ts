import type { RoomLayoutFloor } from "../roomLayout.js";
import { FLOOR_LOOKS } from "../surfaces/floorLooks.js";
import type { Area } from "./mapPen.js";

/**
 * The server cuts round floors into strips of this depth to find out where water stops people. When the strips of all of them lie in the same rows,
 * a river or a pond costs a tenth of the work. Nobody sees the difference: a floor moves or grows by at most a quarter of a metre.
 */
const STRIP_M = 0.5;
const onStrip = (value: number) => Math.round(value / STRIP_M) * STRIP_M;

/** A round floor whose strips lie in the common rows. */
export function inRows<Floor extends Area>(area: Floor): Floor { const depth = Math.max(STRIP_M, onStrip(area.depth)), north = onStrip(area.z - area.depth / 2); return { ...area, depth, z: north + depth / 2 }; }

const meet = (a: Area, b: Area) => Math.abs(a.x - b.x) < (a.width + b.width) / 2 && Math.abs(a.z - b.z) < (a.depth + b.depth) / 2;
/** Rings around one middle stay rings: their middle moves to the nearest row, and their depth changes by whole strips on both sides. */
function ringInRows<Floor extends Area>(floor: Floor): Floor { const z = onStrip(floor.z * 2) / 2, half = Math.max(STRIP_M / 2, onStrip(floor.depth / 2 - (z % STRIP_M)) + (z % STRIP_M)); return { ...floor, z, depth: 2 * Math.abs(half) }; }
/** Puts the ponds of gardens and everything round that touches them into the common rows. */
export function pondsInRows(floors: RoomLayoutFloor[]): void {
  const ponds = floors.filter(({ look }) => FLOOR_LOOKS[look].blocks);
  floors.forEach((floor, i) => { if (floor.shape === "round" && ponds.some((pond) => meet(pond, floor))) floors[i] = ringInRows(floor); });
}
