import { ROOM_PROP_CATALOG, type RoomLayoutZone } from "./roomLayout.js";
import type { StarterPlacement } from "./campusFurnishingTemplates.js";

/**
 * Ship prop rotation, phase 2 (PROJECT_DOCS.md, Ship prop rotation): each team meeting room shows a few mid-size ship
 * props against its far and side walls, taken from the office's run through the pool, so the props studios cannot hold
 * are used too.
 */
export const MEETING_SHOWCASE_COUNT = 16;
/** Keeps an aisle round every showcase piece, so it never closes a walking route. */
const SHOWCASE_CLEARANCE_M = 0.6;
const WALL_INSET_M = 0.25;
const SCAN_STEP_M = 0.5;

type Item = { asset: string; placementClass?: string; width: number; depth: number; collision?: boolean };
const shipItems = (ROOM_PROP_CATALOG as readonly Item[]).filter((item) => item.asset.startsWith("vx-"));
/** Standing pieces bigger than a studio accent but no more than 2 × 2 m. */
export const MEETING_SHOWCASE_POOL: readonly string[] = shipItems
  .filter((item) => !/^vx-(tree|planter|flower-bed|bench|street|fountain|picnic|umbrella|statue|game-hoop|building)-/.test(item.asset) && ["floor", "seat", "surface"].includes(item.placementClass ?? "") && item.width <= 2 && item.depth <= 2 && item.width * item.depth > 1)
  .map((item) => item.asset);

type Rect = { minX: number; maxX: number; minZ: number; maxZ: number };
function rectOf(asset: string, xM: number, zM: number, rotationRad = 0, pad = 0): Rect | null {
  const item = ROOM_PROP_CATALOG.find((entry) => entry.asset === asset);
  if (!item) return null;
  const turned = Math.abs(Math.sin(rotationRad)) > 0.5;
  const hx = (turned ? item.depth : item.width) / 2 + pad, hz = (turned ? item.width : item.depth) / 2 + pad;
  return { minX: xM - hx, maxX: xM + hx, minZ: zM - hz, maxZ: zM + hz };
}
const overlaps = (a: Rect, b: Rect) => a.minX < b.maxX && b.minX < a.maxX && a.minZ < b.maxZ && b.minZ < a.maxZ;

/**
 * Up to MEETING_SHOWCASE_COUNT pool items from `start`, each on the first free spot along the far wall (away from the
 * door at `doorSide` z) and then the side walls, facing into the room. A piece that finds no spot is skipped.
 */
export function meetingShowcasePlacements(zone: Pick<RoomLayoutZone, "width" | "depth">, placed: readonly StarterPlacement[], doorSide: 1 | -1, start: number): StarterPlacement[] {
  const blockers = placed.filter((item) => item.collision !== false && !item.supported && item.elevationM === undefined)
    .map((item) => rectOf(item.asset, item.xM, item.zM, item.rotationRad)).filter((rect): rect is Rect => rect !== null);
  const halfW = zone.width / 2, halfD = zone.depth / 2;
  const out: StarterPlacement[] = [];
  for (let k = 0; k < MEETING_SHOWCASE_COUNT; k++) {
    const asset = MEETING_SHOWCASE_POOL[(((start + k) % MEETING_SHOWCASE_POOL.length) + MEETING_SHOWCASE_POOL.length) % MEETING_SHOWCASE_POOL.length]!;
    const item = ROOM_PROP_CATALOG.find((entry) => entry.asset === asset)!;
    const spots: { xM: number; zM: number; rotationRad: number }[] = [];
    // Far wall: front (+z in the model) faces the door side.
    const farZ = -doorSide * (halfD - WALL_INSET_M - item.depth / 2);
    for (let x = -halfW + WALL_INSET_M + item.width / 2; x <= halfW - WALL_INSET_M - item.width / 2 + 1e-9; x += SCAN_STEP_M) spots.push({ xM: x, zM: farZ, rotationRad: doorSide > 0 ? 0 : Math.PI });
    // Side walls, facing the middle of the room.
    for (const side of [-1, 1] as const) {
      const xM = side * (halfW - WALL_INSET_M - item.depth / 2);
      for (let z = -halfD + WALL_INSET_M + item.width / 2; z <= halfD - WALL_INSET_M - item.width / 2 + 1e-9; z += SCAN_STEP_M) spots.push({ xM, zM: z, rotationRad: -side * Math.PI / 2 });
    }
    const spot = spots.find(({ xM, zM, rotationRad }) => {
      const padded = rectOf(asset, xM, zM, rotationRad, SHOWCASE_CLEARANCE_M)!;
      return !blockers.some((other) => overlaps(padded, other));
    });
    if (!spot) continue;
    const round = (value: number) => Math.round(value * 100) / 100;
    out.push({ key: `showcase-${k + 1}`, asset, xM: round(spot.xM), zM: round(spot.zM), rotationRad: spot.rotationRad });
    blockers.push(rectOf(asset, spot.xM, spot.zM, spot.rotationRad)!);
  }
  return out;
}
