import { MAP_LIMITS } from "./mapLimits.js";
import { VOXEL_PROP_CATALOG } from "./voxelProps/index.js";
import { ART_CATALOG } from "./artLibrary/index.js";
import { PLAYER_RADIUS_M } from "./playerScale.js";
import { isRoomWallFinish, type RoomWallFinish } from "./wallFinish.js";
import type { RoomLayoutProp, RoomPropDefinition, RoomPropEditorRole } from "./roomPropTypes.js";
import { formatTemplateRoadways } from "./templateRoadwayFormat.js";
import { readRoomLayoutProps, ROOM_PROP_BLOCK_SIZE_M, roomPropBlockFootprint } from "./roomLayoutProps.js";
import { CIVIC_PARK_PROP_CATALOG } from "./campusCivicParkCatalog.js";
import { CIVIC_ROOM_PROP_CATALOG } from "./campusCivicRoomCatalog.js";
import { VEHICLE_MODEL_LENGTH_M, VEHICLE_MODEL_WIDTH_M } from "./vehicleFootprints.js";
import { TRANSPORTERS } from "./transporters.js";
import type { FloorLookId } from "./surfaces/floorLooks.js";
import { readFloors, readGround, readWallBack } from "./surfaces/readSurfaces.js";
/** Office-owned shared props snapshot; configVersion is independent from the admin map version. */
export type { RoomLayoutProp, RoomPropDefinition, RoomPropEditorRole } from "./roomPropTypes.js";
export { ROOM_PROP_BLOCK_SIZE_M, roomPropBlockFootprint, snapPropCenterToGrid } from "./roomLayoutProps.js";
export type OfficePropsSnapshot = { props: RoomLayoutProp[]; configVersion: number };

/** `private` is a person's desk and `meeting` a room with its own voice room. A `restroom` is where the Toilet status goes, and a
 * `place` is a name on the map, such as a café: people there hear each other by distance, as everywhere outside of rooms. */
export const ROOM_LAYOUT_ZONE_KINDS = ["private", "meeting", "restroom", "place"] as const;
export type RoomLayoutZoneKind = (typeof ROOM_LAYOUT_ZONE_KINDS)[number];
export type RoomLayoutZone = { id: string; name: string; kind: RoomLayoutZoneKind; ownerUsername?: string; x: number; z: number; width: number; depth: number; color: string };

/** Walls and doorways are drawn in code; there are no model walls or door frames to pick. Kept as empty lists so saved
 * layouts that name an old model still read (the model is dropped and the wall draws in its finish). */
export const ROOM_WALL_MODEL_ASSETS: readonly string[] = [];
export const ROOM_DOOR_FRAME_ASSETS: readonly string[] = [];
export type RoomLayoutWall = { id: string; axis: "horizontal" | "vertical"; x: number; z: number; length: number; thickness: number; height: number; color?: string; finish?: RoomWallFinish;
  /** Look of the north or west side when it differs from the other side. */
  back?: { finish: RoomWallFinish; color?: string }; asset?: string };
export type RoomLayoutDoor = { id: string; wallId: string; offset: number; width: number; kind?: "door" | "opening"; leaves?: 1 | 2; asset?: string };
export type RoomLayoutRoadway = { id: string; x: number; z: number; width: number; depth: number; kind: "major" | "small" };
/** A piece of floor or ground, drawn over the ones before it. */
export type RoomLayoutFloor = { id: string; x: number; z: number; width: number; depth: number; look: FloorLookId; color?: string; shape?: "round";
  /** Height of its surface above the ground in metres. Without it the floor lies on whatever is below it. */
  rise?: number;
  /** A flight of steps that climbs toward this side, from `from` (0 when left out) up to `rise`. */
  steps?: FloorStepsSide; from?: number };
export type FloorStepsSide = "north" | "south" | "east" | "west";
/** What lies under all floors. A map that has it is a painted map: its rooms draw no floor of their own. */
export type RoomLayoutGround = { look: FloorLookId; color?: string };
export type RoomLayout = { version: 1; ground?: RoomLayoutGround; floors?: RoomLayoutFloor[]; props: RoomLayoutProp[]; zones: RoomLayoutZone[]; walls: RoomLayoutWall[]; doors: RoomLayoutDoor[]; roadways?: RoomLayoutRoadway[]; dimensions?: { width: number; depth: number }; spawnPoint?: { x: number; z: number } };

/** Axis-aligned ground footprint used by movement and collision for a rotated prop. */
export function roomPropCollisionFootprint(prop: Pick<RoomLayoutProp, "width" | "depth" | "rotation"> & Partial<Pick<RoomLayoutProp, "asset">>) {
  // Small seat props keep a cell-sized editor footprint, but their movement
  // blocker must match the authored furniture size. Sofas still block their
  // full natural length, while single chairs stay chair-sized.
  const definition = prop.asset ? roomPropDefinition(prop.asset) : undefined;
  const width = definition?.collision && definition.collisionWidth != null ? definition.collisionWidth : definition?.interaction === "sit" ? definition.collisionWidth ?? definition.width : prop.width;
  const depth = definition?.collision && definition.collisionDepth != null ? definition.collisionDepth : definition?.interaction === "sit" ? definition.collisionDepth ?? definition.depth : prop.depth;
  const scale = definition?.interaction === "sit" ? definition.collisionScale ?? 1 : 1;
  const cos = Math.abs(Math.cos(prop.rotation));
  const sin = Math.abs(Math.sin(prop.rotation));
  return {
    width: width * scale * cos + depth * scale * sin,
    depth: depth * scale * cos + width * scale * sin,
  };
}

/** Chairs and sofas need less clearance than the full avatar radius to avoid oversized no-go zones. */
export function roomPropCollisionClearanceRadius(prop: Pick<RoomLayoutProp, "asset">, fallback = PLAYER_RADIUS_M) {
  const definition = ROOM_PROP_CATALOG.find((item) => item.asset === prop.asset);
  return definition?.interaction === "sit" ? definition.collisionClearanceRadius ?? fallback : fallback;
}

/** Every prop occupies at least one editor grid cell in each horizontal dimension. */
const MIN_ROOM_PROP_FOOTPRINT = ROOM_PROP_BLOCK_SIZE_M;

const OFFICE_GEOMETRY_PROPS: RoomPropDefinition[] = [
  { asset: "office-townhall-stage", label: "Town Hall · Stage", width: 6, depth: 3, height: 0.45, collision: false, geometry: "townhall-stage", group: "Town Hall", preview: "/assets/office-props/townhall-stage.svg" },
  { asset: "office-townhall-podium", label: "Town Hall · Podium", width: 1.2, depth: 1, height: 1.2, collision: true, collisionWidth: 0.813, collisionDepth: 0.655, geometry: "townhall-podium", group: "Town Hall", preview: "/assets/office-props/townhall-podium.svg" },
  { asset: "office-restroom-partition", label: "Restroom · Privacy divider", width: 2, depth: 1, height: 2, collision: false, geometry: "restroom-partition", group: "Restroom", preview: "/assets/office-props/restroom-partition.svg" },
  { asset: "office-restroom-wash-backboard", label: "Restroom · Wash island backboard", width: 10.8, depth: 0.16, height: 2.2, collision: true, collisionWidth: 10.8, collisionDepth: 0.16, geometry: "restroom-wash-backboard", group: "Restroom", preview: "/assets/office-props/restroom-partition.svg" },
  { asset: "office-wayfinding-sign", label: "Wayfinding · Blank sign", width: 1.2, depth: 1, height: 2, collision: false, geometry: "wayfinding-sign", group: "Roads · Signs", preview: "/assets/office-props/wayfinding-sign.svg" },
  { asset: "office-wall-picture", label: "Office · Framed wall art", width: 1.2, depth: 0.14, height: 0.9, collision: false, geometry: "wall-picture", wallMounted: true, group: "Wall décor", preview: "/assets/office-props/wall-picture.svg" },
  { asset: "office-wall-shelf", label: "Office · Floating bookshelf", width: 1.2, depth: 0.34, height: 0.62, collision: false, geometry: "wall-shelf", wallMounted: true, group: "Wall décor", preview: "/assets/office-props/wall-shelf.svg" },
];

const ROOM_PROP_CATALOG_BASE: ReadonlyArray<RoomPropDefinition> = [
  ...OFFICE_GEOMETRY_PROPS,
  ...CIVIC_PARK_PROP_CATALOG,
  ...CIVIC_ROOM_PROP_CATALOG,
  ...TRANSPORTERS.map((t): RoomPropDefinition => ({ asset: t.id, label: t.label, height: t.heightM, width: t.widthM + 0.2, depth: VEHICLE_MODEL_LENGTH_M + 0.2, collision: true, group: "Vehicles", vehicleId: t.id })),
];

/** Things that people lie on. */
export const isRoomPropBed = (asset: string) => /^(?:vx-(?:bed|bunk-bed)|gv-(?:bed|hammock|sleeping-pod))(?:-|$)/.test(asset);
function roomPropEditorRole(item: RoomPropDefinition): RoomPropEditorRole {
  if (item.editorRole) return item.editorRole;
  if (item.vehicleId || item.group === "Vehicles") return "map-component";
  if (/^vx-(tree|rock|flower-bed|fountain|street|bench|picnic|umbrella|planter)-/.test(item.asset)) return "map-component";
  return "object";
}

/** Shared behavioral hints for the prop library. Placement/interaction support can be enabled progressively. */
export const ROOM_PROP_CATALOG: ReadonlyArray<RoomPropDefinition> = [...ART_CATALOG, ...ROOM_PROP_CATALOG_BASE, ...VOXEL_PROP_CATALOG].map((item) => {
  const sizedItem = item;
  // Every prop declares its placement role (voxelPropTypes.ts); nothing is guessed from names.
  const shelf = sizedItem.placementClass === "shelf";
  const seat = sizedItem.interaction === "sit";
  const bed = isRoomPropBed(sizedItem.asset);
  const surface = sizedItem.placementClass === "surface";
  const small = sizedItem.placementClass === "small";
  const tabletopItem = small && !shelf && !seat && !surface;
  const editorRole = roomPropEditorRole(sizedItem);
  const vehicleWidth = sizedItem.vehicleId ? VEHICLE_MODEL_WIDTH_M[sizedItem.vehicleId] : undefined;
  const blockFootprint = roomPropBlockFootprint(sizedItem.width, sizedItem.depth);
  return {
    ...sizedItem,
    editorRole,
    // Tabletop items fit by model size. Floor placement uses the editor grid.
    width: tabletopItem ? sizedItem.width : Math.max(MIN_ROOM_PROP_FOOTPRINT, blockFootprint.width),
    depth: tabletopItem ? sizedItem.depth : Math.max(MIN_ROOM_PROP_FOOTPRINT, blockFootprint.depth),
    ...(sizedItem.collision ? {
      collisionWidth: vehicleWidth ?? sizedItem.collisionWidth ?? sizedItem.width,
      collisionDepth: vehicleWidth !== undefined ? VEHICLE_MODEL_LENGTH_M : sizedItem.collisionDepth ?? sizedItem.depth,
    } : {}),
    placementClass: shelf ? "shelf" : seat ? "seat" : surface ? "surface" : small ? "small" : "floor",
    ...(shelf ? { supportsPlacement: "shelf-top" as const, stackable: true } : {}),
    ...(surface ? { supportsPlacement: "tabletop" as const } : {}),
    ...(seat || bed ? {
      interaction: "sit" as const,
      collisionWidth: sizedItem.collisionWidth ?? sizedItem.width,
      collisionDepth: sizedItem.collisionDepth ?? sizedItem.depth,
      collisionScale: bed ? 1 : 0.9,
      collisionClearanceRadius: 0.2,
      // Seat surfaces sit well below the top of a chair/sofa model. A fixed
      // fraction of the complete model height was putting avatars above the
      // cushions, especially on low couches and benches.
      seatHeight: sizedItem.seatHeight ?? Math.min(0.4, Math.max(0.18, sizedItem.height * 0.4)),
    } : {}),
  };
});

/** Beds that are wider than deep have their pillow at the west end. */
const LONG_BED_TURN_RAD = Math.PI / 2;
/** `facingRad` is the way the person there looks (0 = south): out of the front of a seat, and along a bed. */
export type RoomPropSeatAnchor = { index: number; x: number; z: number; y: number; facingRad: number; localX: number; localZ: number };

/**
 * Return stable individual seating positions for a sit-interactable prop.
 * Long props receive one place per block of usable length (a 3 m sofa seats
 * three), while normal chairs remain single-seat. Local X is the primary axis;
 * deeper benches rotate the seating row onto local Z.
 */
export function roomPropSeatAnchors(prop: RoomLayoutProp, definition = ROOM_PROP_CATALOG.find((item) => item.asset === prop.asset), renderedScale = 1): RoomPropSeatAnchor[] {
  if (definition?.interaction !== "sit") return [];
  const bed = isRoomPropBed(prop.asset);
  const useX = prop.width >= prop.depth;
  const length = useX ? prop.width : prop.depth;
  const capacity = bed ? (/^(?:vx|gv)-bed-double-/.test(prop.asset) ? 2 : 1) : Math.max(1, Math.min(12, Math.round(length)));
  const spacing = capacity > 1 ? (bed ? prop.width / capacity : length / capacity) : 0;
  const cos = Math.cos(prop.rotation);
  const sin = Math.sin(prop.rotation);
  return Array.from({ length: capacity }, (_, index) => {
    const along = (index - (capacity - 1) / 2) * spacing;
    const localX = bed || useX ? along : 0;
    const localZ = bed || useX ? 0 : along;
    return {
      index,
      x: prop.x + localX * cos + localZ * sin,
      z: prop.z - localX * sin + localZ * cos,
      // The rendered model may be reduced to fit its footprint after the
      // authored height normalization. Match the seat anchor to that exact
      // final scale so wide sofas and compact chairs do not leave the avatar
      // floating above (or embedded in) the cushion.
      y: (definition.seatHeight ?? Math.min(0.43, definition.height * 0.43)) * Math.max(0.01, renderedScale),
      // Seats have their front toward -z at rotation 0.
      facingRad: prop.rotation + (!bed ? Math.PI : useX && capacity === 1 ? LONG_BED_TURN_RAD : 0),
      localX,
      localZ,
    };
  });
}

const ROOM_PROP_SEAT_SUFFIX = /::seat:(\d+)$/;
export function roomPropSeatReference(propId: string, seatIndex: number) {
  return `${propId}::seat:${seatIndex}`;
}
export function parseRoomPropSeatReference(reference: string) {
  const match = ROOM_PROP_SEAT_SUFFIX.exec(reference);
  return match
    ? { propId: reference.slice(0, match.index), seatIndex: Number(match[1]) }
    : { propId: reference, seatIndex: 0 };
}

const ROOM_PROP_DEFINITION_BY_ASSET: ReadonlyMap<string, RoomPropDefinition> = (() => {
  const byAsset = new Map<string, RoomPropDefinition>();
  // First entry wins, matching the Array.find() lookups this replaces.
  for (const entry of ROOM_PROP_CATALOG) if (!byAsset.has(entry.asset)) byAsset.set(entry.asset, entry);
  return byAsset;
})();
/** O(1) catalog lookup by asset id. */
export function roomPropDefinition(asset: string): RoomPropDefinition | undefined {
  return ROOM_PROP_DEFINITION_BY_ASSET.get(asset);
}

function canSupportPlacement(surface: RoomPropDefinition | undefined, placementClass: "small" | "shelf") {
  return placementClass === "small"
    ? surface?.supportsPlacement === "tabletop" || surface?.supportsPlacement === "shelf-top"
    : surface?.placementClass === "shelf";
}

function placementSupportCandidate(item: RoomPropDefinition, prop: RoomLayoutProp, surface: RoomPropDefinition, x: number, z: number, rotation: number) {
  const dx = x - prop.x;
  const dz = z - prop.z;
  const cos = Math.cos(prop.rotation);
  const sin = Math.sin(prop.rotation);
  const localX = dx * cos + dz * sin;
  const localZ = -dx * sin + dz * cos;
  const itemCos = Math.abs(Math.cos(rotation - prop.rotation));
  const itemSin = Math.abs(Math.sin(rotation - prop.rotation));
  const itemWidth = item.width * itemCos + item.depth * itemSin;
  const itemDepth = item.depth * itemCos + item.width * itemSin;
  // Exact-fit props (including 1 × 1 m items on a 1 × 1 m surface) are valid;
  // allow only a tiny tolerance for floating-point rounding at the edges.
  if (Math.abs(localX) + itemWidth / 2 > prop.width / 2 + 0.001 || Math.abs(localZ) + itemDepth / 2 > prop.depth / 2 + 0.001) return null;
  return { prop, surface, elevation: (prop.elevation ?? 0) + surface.height, distance: Math.hypot(dx, dz) };
}

type PlacementSupport = NonNullable<ReturnType<typeof placementSupportCandidate>>;

/** Return the top height for a compatible supporting prop under an object's center. */
export function roomPropPlacementSupport(props: readonly RoomLayoutProp[], asset: string, x: number, z: number, rotation = 0): PlacementSupport | null {
  const item = roomPropDefinition(asset);
  if (!item || (item.placementClass !== "small" && item.placementClass !== "shelf")) return null;
  let best: PlacementSupport | null = null;
  for (const prop of props) {
    const surface = roomPropDefinition(prop.asset);
    if (!surface || !canSupportPlacement(surface, item.placementClass)) continue;
    const candidate = placementSupportCandidate(item, prop, surface, x, z, rotation);
    // Highest surface wins, then the nearest; the earliest prop wins exact ties.
    if (candidate && (!best || candidate.elevation > best.elevation || (candidate.elevation === best.elevation && candidate.distance < best.distance))) best = candidate;
  }
  return best;
}

const SUPPORT_INDEX_CELL = 4;
const SUPPORT_INDEX_MAX_CELLS = 400;

/**
 * Spatial index for repeated placement-support queries over one prop array.
 * Results match roomPropPlacementSupport() exactly, but a query only looks at
 * props near the point instead of the whole array. The array is read live, so
 * callers may replace entries or change elevations between queries as long as
 * positions and assets stay the same.
 */
export function createRoomPropSupportIndex(props: readonly RoomLayoutProp[]) {
  const cells = new Map<string, number[]>();
  const supporters: number[] = [];
  let maxRadius = 0;
  const key = (cx: number, cz: number) => `${cx},${cz}`;
  props.forEach((prop, slot) => {
    const surface = roomPropDefinition(prop.asset);
    if (!surface) return;
    const supportsSmall = canSupportPlacement(surface, "small");
    const supportsShelf = canSupportPlacement(surface, "shelf");
    if (!supportsSmall && !supportsShelf) return;
    supporters.push(slot);
    // Entries may later be replaced with catalog-sized copies; cover both sizes.
    const radius = Math.hypot(Math.max(prop.width, surface.width), Math.max(prop.depth, surface.depth)) / 2;
    maxRadius = Math.max(maxRadius, radius);
    const cellKey = key(Math.floor(prop.x / SUPPORT_INDEX_CELL), Math.floor(prop.z / SUPPORT_INDEX_CELL));
    const bucket = cells.get(cellKey);
    if (bucket) bucket.push(slot); else cells.set(cellKey, [slot]);
  });
  const reach = maxRadius + 0.01;

  return {
    find(asset: string, x: number, z: number, rotation = 0, excludeId?: string): PlacementSupport | null {
      const item = roomPropDefinition(asset);
      if (!item || (item.placementClass !== "small" && item.placementClass !== "shelf")) return null;
      const minX = Math.floor((x - reach) / SUPPORT_INDEX_CELL);
      const maxX = Math.floor((x + reach) / SUPPORT_INDEX_CELL);
      const minZ = Math.floor((z - reach) / SUPPORT_INDEX_CELL);
      const maxZ = Math.floor((z + reach) / SUPPORT_INDEX_CELL);
      let slots: number[];
      if ((maxX - minX + 1) * (maxZ - minZ + 1) > SUPPORT_INDEX_MAX_CELLS) {
        slots = supporters;
      } else {
        slots = [];
        for (let cx = minX; cx <= maxX; cx += 1) for (let cz = minZ; cz <= maxZ; cz += 1) {
          const bucket = cells.get(key(cx, cz));
          if (bucket) slots.push(...bucket);
        }
      }
      let best: PlacementSupport | null = null;
      let bestSlot = -1;
      for (const slot of slots) {
        const prop = props[slot]!;
        if (prop.id === excludeId) continue;
        const surface = roomPropDefinition(prop.asset)!;
        if (!canSupportPlacement(surface, item.placementClass)) continue;
        const candidate = placementSupportCandidate(item, prop, surface, x, z, rotation);
        if (!candidate) continue;
        if (!best || candidate.elevation > best.elevation
          || (candidate.elevation === best.elevation && (candidate.distance < best.distance || (candidate.distance === best.distance && slot < bestSlot)))) {
          best = candidate;
          bestSlot = slot;
        }
      }
      return best;
    },
  };
}

export function readRoomLayout(config: unknown): RoomLayout {
  if (typeof config !== "object" || config === null || !("layout" in config)) return { version: 1, props: [], zones: [], walls: [], doors: [] };
  const raw = (config as { layout?: unknown }).layout;
  if (typeof raw !== "object" || raw === null) return { version: 1, props: [], zones: [], walls: [], doors: [] };
  const record = raw as { props?: unknown; zones?: unknown; walls?: unknown; doors?: unknown; roadways?: unknown; dimensions?: unknown; spawnPoint?: unknown };
  const rawDimensions = typeof record.dimensions === "object" && record.dimensions !== null ? record.dimensions as { width?: unknown; depth?: unknown } : null;
  const dimensions = rawDimensions && Number.isFinite(rawDimensions.width) && Number.isFinite(rawDimensions.depth) && Number(rawDimensions.width) >= 40 && Number(rawDimensions.width) <= 1000 && Number(rawDimensions.depth) >= 40 && Number(rawDimensions.depth) <= 1000
    ? { width: Number(rawDimensions.width), depth: Number(rawDimensions.depth) }
    : undefined;
  const halfWidth = (dimensions?.width ?? 200) / 2;
  const halfDepth = (dimensions?.depth ?? 250) / 2;
  const spawn = typeof record.spawnPoint === "object" && record.spawnPoint !== null ? record.spawnPoint as { x?: unknown; z?: unknown } : null;
  const spawnPoint = spawn && Number.isFinite(spawn.x) && Number.isFinite(spawn.z) && Math.abs(Number(spawn.x)) <= halfWidth && Math.abs(Number(spawn.z)) <= halfDepth
    ? { x: Number(spawn.x), z: Number(spawn.z) }
    : undefined;
  const props = readRoomLayoutProps(record.props, ROOM_PROP_CATALOG);
  const zones = Array.isArray(record.zones) ? record.zones.flatMap((item): RoomLayoutZone[] => {
    if (typeof item !== "object" || item === null) return [];
    const z = item as Partial<RoomLayoutZone>;
    if (typeof z.id !== "string" || typeof z.name !== "string" || ![z.x, z.z, z.width, z.depth].every(Number.isFinite)) return [];
    const kind = ROOM_LAYOUT_ZONE_KINDS.find((known) => known === z.kind) ?? "private";
    return [{ id: z.id, name: z.name.slice(0, 32), kind, ...(kind === "private" && typeof z.ownerUsername === "string" && z.ownerUsername.trim() ? { ownerUsername: z.ownerUsername.trim().slice(0, 64) } : {}), x: Number(z.x), z: Number(z.z), width: Number(z.width), depth: Number(z.depth), color: typeof z.color === "string" && /^#[0-9a-f]{6}$/i.test(z.color) ? z.color : kind === "meeting" ? "#8ecae6" : kind === "restroom" ? "#70c1b3" : "#ffb703" }];
  }) : [];
  const walls = Array.isArray(record.walls) ? record.walls.flatMap((item): RoomLayoutWall[] => {
    if (typeof item !== "object" || item === null) return [];
    const wall = item as Partial<RoomLayoutWall>;
    if (typeof wall.id !== "string" || (wall.axis !== "horizontal" && wall.axis !== "vertical") || ![wall.x, wall.z, wall.length].every(Number.isFinite)) return [];
    const length = Math.min(200, Math.max(1, Number(wall.length)));
    return [{ id: wall.id, axis: wall.axis, x: Number(wall.x), z: Number(wall.z), length, thickness: Math.min(1, Math.max(0.08, Number.isFinite(wall.thickness) ? Number(wall.thickness) : 0.2)), height: Math.min(6, Math.max(1, Number.isFinite(wall.height) ? Number(wall.height) : 2.4)), ...(typeof wall.color === "string" && /^#[0-9a-f]{6}$/i.test(wall.color) ? { color: wall.color } : {}), ...(isRoomWallFinish(wall.finish) ? { finish: wall.finish } : {}), ...readWallBack(wall.back), ...(typeof wall.asset === "string" && ROOM_WALL_MODEL_ASSETS.includes(wall.asset) ? { asset: wall.asset } : {}) }];
  }).slice(0, MAP_LIMITS.walls) : [];
  const wallIds = new Set(walls.map((wall) => wall.id));
  const doors = Array.isArray(record.doors) ? record.doors.flatMap((item): RoomLayoutDoor[] => {
    if (typeof item !== "object" || item === null) return [];
    const door = item as Partial<RoomLayoutDoor>;
    if (typeof door.id !== "string" || typeof door.wallId !== "string" || !wallIds.has(door.wallId) || !Number.isFinite(door.offset)) return [];
    const doorId = door.id;
    const doorWallId = door.wallId;
    // Earlier campus generator versions stored each generated room entrance
    // as an opening with an id ending in "-door". Upgrade only those known
    // generated entries while reading so existing saved campuses gain real
    // door leaves without changing intentional openings from the map editor.
    const generatedZone = door.kind === "opening"
      ? zones.find((zone) => doorId === `${zone.id}-door` && doorWallId.startsWith(`${zone.id}-wall-`))
      : undefined;
    const leaves = generatedZone?.kind === "private" || generatedZone?.kind === "restroom"
      ? 1 as const
      : door.leaves === 2 || generatedZone ? 2 as const : 1 as const;
    return [{ id: generatedZone ? `${generatedZone.id}-entrance-1` : doorId, wallId: doorWallId, offset: Number(door.offset), width: Math.min(4, Math.max(0.6, Number.isFinite(door.width) ? Number(door.width) : 1.2)), kind: generatedZone ? "door" : door.kind === "opening" ? "opening" : "door", leaves, ...(typeof door.asset === "string" && ROOM_DOOR_FRAME_ASSETS.includes(door.asset) ? { asset: door.asset } : {}) }];
  }).slice(0, MAP_LIMITS.doors) : [];
  const roadways = Array.isArray(record.roadways) ? record.roadways.flatMap((item) => {
    if (typeof item !== "object" || item === null) return [];
    const road = item as Record<string, unknown>;
    if (typeof road.id !== "string" || ![road.x, road.z, road.width, road.depth].every(Number.isFinite) || Number(road.width) < 1 || Number(road.depth) < 1) return [];
    return [{ id: road.id, x: Number(road.x), z: Number(road.z), width: Number(road.width), depth: Number(road.depth), kind: road.kind === "small" ? "small" as const : "major" as const }];
  }).slice(0, MAP_LIMITS.roadways) : [];
  const formattedRoadways = formatTemplateRoadways(roadways);
  const ground = readGround((raw as { ground?: unknown }).ground), floors = readFloors((raw as { floors?: unknown }).floors);
  return { version: 1, ...(ground ? { ground } : {}), ...(floors.length ? { floors } : {}), props, zones, walls, doors, ...(formattedRoadways.length ? { roadways: formattedRoadways } : {}), ...(dimensions ? { dimensions } : {}), ...(spawnPoint ? { spawnPoint } : {}) };
}
