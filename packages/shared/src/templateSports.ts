import type { RoomLayout, RoomLayoutProp } from "./roomLayout.js";
import { roomPropDefinition } from "./roomLayout.js";
import { MAP_LIMITS } from "./mapLimits.js";

export const TEMPLATE_SPORT_ASSETS = ["activity-kart", "activity-football", "activity-basketball", "activity-tennis", "activity-race", "activity-golf", "activity-badminton", "activity-pingpong", "activity-chess"] as const;
const PARK_WIDTH_M = 128, PARK_DEPTH_M = 74, EDGE_GAP_M = 4, MAX_MAP_SIZE_M = 1000;
const SLOTS_M: Record<typeof TEMPLATE_SPORT_ASSETS[number], readonly [number, number]> = {
  "activity-kart": [-42, 0],
  "activity-football": [-12, -15],
  "activity-basketball": [9, -15],
  "activity-tennis": [28, -15],
  "activity-race": [44, -15],
  "activity-golf": [-12, 16],
  "activity-badminton": [4, 15],
  "activity-pingpong": [19, 15],
  "activity-chess": [30, 15],
};
const WALK_WIDTH_M = 4, PROMENADE_Z_M = 3;
const ENTRANCE_START_M = -PARK_DEPTH_M / 2 - EDGE_GAP_M;
const PARK_ID = "template-sports";

/** Adds a walkable sports park to a newly generated map without moving its rooms. */
export function addTemplateSports(layout: RoomLayout, enabled: (asset: string) => boolean = () => true): RoomLayout {
  const assets = TEMPLATE_SPORT_ASSETS.filter(asset => enabled(asset) && !layout.props.some(prop => prop.asset === asset)).slice(0, Math.max(0, MAP_LIMITS.props - layout.props.length));
  if (!assets.length) return layout;
  const width = layout.dimensions?.width ?? 200, depth = layout.dimensions?.depth ?? 250;
  const existingPark = layout.floors?.find(floor => floor.id === `${PARK_ID}-lawn`);
  const extendM = 2 * (EDGE_GAP_M + PARK_DEPTH_M);
  const east = existingPark ? existingPark.depth === PARK_WIDTH_M : depth + extendM > MAX_MAP_SIZE_M;
  if (!existingPark && (east && width + extendM > MAX_MAP_SIZE_M || (layout.floors?.length ?? 0) + 3 > MAP_LIMITS.floors)) return layout;
  const offset = existingPark ? east ? existingPark.x : existingPark.z : (east ? width : depth) / 2 + EDGE_GAP_M + PARK_DEPTH_M / 2;
  const place = (x: number, z: number) => east ? { x: offset + z, z: -x } : { x, z: offset + z };
  const added: RoomLayoutProp[] = assets.map(asset => {
    const [x, z] = SLOTS_M[asset], definition = roomPropDefinition(asset);
    if (!definition) throw new Error(`Unknown template sport ${asset}`);
    return { id: `${PARK_ID}-${asset}`, asset, ...place(x, z), rotation: east ? Math.PI / 2 : 0, width: definition.width, depth: definition.depth, collision: definition.collision };
  });
  const dimensions = existingPark ? layout.dimensions : east ? { width: width + extendM, depth: Math.max(depth, PARK_WIDTH_M) } : { width: Math.max(width, PARK_WIDTH_M), depth: depth + extendM };
  const floor = (id: string, x: number, z: number, w: number, d: number, look: "grass" | "slabs", color: string) => ({ id: `${PARK_ID}-${id}`, ...place(x, z), width: east ? d : w, depth: east ? w : d, look, color });
  const floors = existingPark ? [] : [
    floor("lawn", 0, 0, PARK_WIDTH_M, PARK_DEPTH_M, "grass", "#77a566"),
    floor("promenade", 17, PROMENADE_Z_M, 82, WALK_WIDTH_M, "slabs", "#d7c8a2"),
    floor("entrance", -.5, (ENTRANCE_START_M + PROMENADE_Z_M) / 2, WALK_WIDTH_M, PROMENADE_Z_M - ENTRANCE_START_M, "slabs", "#d7c8a2"),
  ];
  return { ...layout, dimensions, props: [...layout.props, ...added], floors: [...(layout.floors ?? []), ...floors] };
}
