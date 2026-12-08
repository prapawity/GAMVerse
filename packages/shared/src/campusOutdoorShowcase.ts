import { ROOM_PROP_CATALOG, type RoomLayout, type RoomLayoutProp } from "./roomLayout.js";
import { STUDIO_SHOWCASE_FLOOR_POOL, STUDIO_SHOWCASE_SHELF_POOL } from "./campusStudioVariety.js";
import { MEETING_SHOWCASE_POOL } from "./campusMeetingShowcase.js";

/**
 * Ship prop rotation, phase 3 (PROJECT_DOCS.md, Ship prop rotation): every ship prop the studios and meeting rooms
 * cannot hold stands on the verges beside the roads, so between them the three phases give every ship prop a place.
 */
/** Pieces that belong outside: greenery, street furniture, fountains, picnic sets and statues. */
const OUTDOOR_FAMILY = /^vx-(tree|planter|flower-bed|bench|street|fountain|picnic|umbrella|statue|game-hoop)-/;
export const OUTDOOR_SHOWCASE_POOL: readonly string[] = (() => {
  const indoors = new Set([...STUDIO_SHOWCASE_FLOOR_POOL, ...STUDIO_SHOWCASE_SHELF_POOL, ...MEETING_SHOWCASE_POOL]);
  const candidates = ROOM_PROP_CATALOG.filter((item) => OUTDOOR_FAMILY.test(item.asset) && item.editorRole !== "building-prefab" && !indoors.has(item.asset) && !item.wallMounted
    && !/^vx-(?:street-(?:lamp|light)|fountain)-/.test(item.asset)
    && !(item.placementClass === "small" && !item.allowFloorPlacement));
  // Alternate families rather than lining up every colour of the same prop.
  const groups = new Map<string, string[]>();
  for (const item of candidates) {
    const family = item.asset.split("-")[1]!;
    const group = groups.get(family) ?? [];
    group.push(item.asset);
    groups.set(family, group);
  }
  const result: string[] = [];
  while ([...groups.values()].some(group => group.length)) for (const group of groups.values()) {
    const asset = group.shift();
    if (asset) result.push(asset);
  }
  return result;
})();
/** Gap from the road edge to a piece, and between pieces along the verge. */
const VERGE_GAP_M = 1.2;
const SPACING_M = 1.5;
/** Room for doors, paths and people round buildings, other props and the map edge. */
const BUILDING_CLEARANCE_M = 2;
const PROP_CLEARANCE_M = 0.6;
const EDGE_MARGIN_M = 2;

type Rect = { minX: number; maxX: number; minZ: number; maxZ: number };
const hit = (a: Rect, b: Rect) => a.minX < b.maxX && b.minX < a.maxX && a.minZ < b.maxZ && b.minZ < a.maxZ;
const around = (x: number, z: number, hx: number, hz: number, pad = 0): Rect => ({ minX: x - hx - pad, maxX: x + hx + pad, minZ: z - hz - pad, maxZ: z + hz + pad });

/** Props for the next stretch of the pool from `start`, one per free verge spot beside each road, facing the road. */
export function outdoorShowcaseProps(layout: RoomLayout, placed: readonly RoomLayoutProp[], start: number): RoomLayoutProp[] {
  const pool = OUTDOOR_SHOWCASE_POOL;
  if (pool.length === 0) return [];
  const blocked: Rect[] = [
    ...layout.zones.map((zone) => around(zone.x, zone.z, zone.width / 2, zone.depth / 2, BUILDING_CLEARANCE_M)),
    ...(layout.roadways ?? []).map((road) => around(road.x, road.z, road.width / 2, road.depth / 2, 0.3)),
    ...placed.map((prop) => around(prop.x, prop.z, prop.width / 2, prop.depth / 2, PROP_CLEARANCE_M)),
  ];
  const halfW = (layout.dimensions?.width ?? Infinity) / 2 - EDGE_MARGIN_M, halfD = (layout.dimensions?.depth ?? Infinity) / 2 - EDGE_MARGIN_M;
  const out: RoomLayoutProp[] = [];
  let next = 0;
  for (const road of layout.roadways ?? []) {
    const alongX = road.width >= road.depth;
    const length = alongX ? road.width : road.depth, half = (alongX ? road.depth : road.width) / 2;
    for (const side of [-1, 1] as const) {
      for (let t = -length / 2 + SPACING_M; t <= length / 2 - SPACING_M && out.length < pool.length; ) {
        const asset = pool[(((start + next) % pool.length) + pool.length) % pool.length]!;
        const item = ROOM_PROP_CATALOG.find((entry) => entry.asset === asset)!;
        // The piece's front (+z in its model) faces the road; a road along x turns it to face ±z.
        const rotation = alongX ? (side > 0 ? Math.PI : 0) : (side > 0 ? -Math.PI / 2 : Math.PI / 2);
        const hx = (alongX ? item.width : item.depth) / 2, hz = (alongX ? item.depth : item.width) / 2;
        const offset = half + VERGE_GAP_M + (alongX ? hz : hx);
        const x = alongX ? road.x + t + hx : road.x + side * offset;
        const z = alongX ? road.z + side * offset : road.z + t + hz;
        const rect = around(x, z, hx, hz);
        const inside = Math.abs(x) + hx <= halfW && Math.abs(z) + hz <= halfD;
        if (inside && !blocked.some((other) => hit(rect, other))) {
          const round = (value: number) => Math.round(value * 100) / 100;
          out.push({ id: `showcase-outdoor-${out.length + 1}`, asset, x: round(x), z: round(z), rotation, width: item.width, depth: item.depth, collision: item.collision });
          blocked.push(around(x, z, hx, hz, PROP_CLEARANCE_M));
          next += 1;
          t += 2 * (alongX ? hx : hz) + SPACING_M;
        } else t += SPACING_M;
      }
    }
  }
  return out;
}
