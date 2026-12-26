import {
  canPlaceFromShelf,
  campusWorldFromConfig,
  createPropPlacementIndex,
  createRoomPropSupportIndex,
  isValidPropInteraction,
  MAP_LIMITS,
  PLAYER_RADIUS_M,
  propPlacementIssue,
  roomPropDefinition,
  spawnProblem,
  type Position,
  type RoomLayout,
  type RoomLayoutProp,
  type RoomLayoutZone,
} from "@gammyverse/shared";
import { DEFAULT_MAP_SIZE, isPropInside } from "../propBoundary.js";

const CLEAR_SPACE_M = 2 * PLAYER_RADIUS_M;
const MIN_ARRIVAL_DISTANCE_M = 3;
const SEARCH_RADIUS_M = 15;
const SEARCH_STEP_M = 0.5;
const MAX_SUPPORT_HEIGHT_M = 15;
const TABLE_STEP_M = 0.25;
type Area = Position & { width: number; depth: number };
const touches = (a: Area, b: Area, gap = 0) =>
  Math.abs(a.x - b.x) < (a.width + b.width) / 2 + gap && Math.abs(a.z - b.z) < (a.depth + b.depth) / 2 + gap;
const inside = (area: Area, point: Position) =>
  Math.abs(point.x - area.x) <= area.width / 2 && Math.abs(point.z - area.z) <= area.depth / 2;
function bounds({ x, z, width, depth, rotation }: RoomLayoutProp): Area {
  const c = Math.abs(Math.cos(rotation)),
    s = Math.abs(Math.sin(rotation));
  return { x, z, width: c * width + s * depth, depth: s * width + c * depth };
}

/** Use only stored metadata and catalogue dimensions. Never turn a raised item into a floor blocker by dropping its elevation. */
function movable(item: RoomLayoutProp) {
  const definition = roomPropDefinition(item.asset);
  if (!definition || !canPlaceFromShelf(item) || !Number.isFinite(item.rotation)) return null;
  if (item.interaction !== undefined && !isValidPropInteraction(item.interaction)) return null;
  const { elevation, ...base } = item;
  const needsSupport = !!elevation || (definition.placementClass === "small" && !definition.allowFloorPlacement);
  const prop = { ...base, collision: definition.collision, width: definition.width, depth: definition.depth };
  return { prop, needsSupport };
}

/** Old rooms are not interchangeable. Automatic placement preserves the offset in the same named desk or meeting zone.
 * The generator has already furnished the house, so never move a new obstacle into one of its paths. */
export function carryRoomObjects(from: RoomLayout, village: RoomLayout, items: readonly RoomLayoutProp[]) {
  const destinations = new Map(village.zones.map((room) => [room.id, room]));
  const rooms = from.zones.filter((room) => destinations.get(room.id)?.kind === room.kind);
  const lookup = createRoomPropSupportIndex(village.props);
  const occupied = village.props.map(bounds);
  const surfaces = village.props.filter((item) => item.elevation).map(bounds);
  const index = createPropPlacementIndex(village);
  const tables = village.props.filter((prop) => roomPropDefinition(prop.asset)?.supportsPlacement);
  const props = [...village.props],
    shelf: RoomLayoutProp[] = [];
  for (const item of items) {
    const plan = movable(item);
    if (!plan || props.length >= MAP_LIMITS.props || (plan.prop.collision && !plan.needsSupport)) {
      shelf.push(item);
      continue;
    }
    const room = rooms.find((zone) => inside(zone, item));
    if (!room) {
      shelf.push(item);
      continue;
    }
    const target = destinations.get(room.id)!;
    const prop: RoomLayoutProp = { ...plan.prop, x: target.x + (item.x - room.x), z: target.z + (item.z - room.z) };
    const fitsRoom = (candidate: RoomLayoutProp) =>
      fits(target, bounds(candidate)) && isPropInside(candidate, village.dimensions ?? DEFAULT_MAP_SIZE);
    if (plan.needsSupport) {
      // A new desk can face the opposite way. Prefer the old offset, then a free surface within this same room.
      const candidates = [prop, ...tables.filter((table) => inside(target, table)).flatMap(tableSpots)];
      const placed = supported(prop, candidates, lookup, surfaces, fitsRoom);
      if (!placed) {
        shelf.push(item);
        continue;
      }
      surfaces.push(bounds(placed));
      props.push(placed);
      occupied.push(bounds(placed));
    } else {
      const area = bounds(prop);
      if (!fitsRoom(prop) || occupied.some((other) => touches(area, other)) || propPlacementIssue(prop, village, index)) {
        shelf.push(item);
        continue;
      }
      props.push(prop);
      occupied.push(area);
    }
  }
  return { layout: { ...village, props }, shelf };
}

/** Leave space for the lamp or flowers often already on a desk. The support index checks the entire footprint. */
function tableSpots({ x, z }: Position) {
  return [
    { x, z },
    { x: x + TABLE_STEP_M, z },
    { x: x - TABLE_STEP_M, z },
    { x, z: z + TABLE_STEP_M },
    { x, z: z - TABLE_STEP_M },
  ];
}

function supported(
  item: RoomLayoutProp,
  spots: readonly Position[],
  lookup: ReturnType<typeof createRoomPropSupportIndex>,
  occupied: readonly Area[],
  fitsArea: (prop: RoomLayoutProp) => boolean,
) {
  for (const { x, z } of spots) {
    const prop = { ...item, x, z };
    if (!fitsArea(prop)) continue;
    const support = lookup.find(prop.asset, x, z, prop.rotation, prop.id);
    if (support && support.elevation <= MAX_SUPPORT_HEIGHT_M && !occupied.some((other) => touches(bounds(prop), other))) {
      return { ...prop, elevation: support.elevation };
    }
  }
  return null;
}

function fits(zone: RoomLayoutZone, area: Area) {
  return Math.abs(zone.x - area.x) + area.width / 2 <= zone.width / 2 && Math.abs(zone.z - area.z) + area.depth / 2 <= zone.depth / 2;
}

/** Nearest rows first, with space in the middle for people arriving. */
function* spots(start: Position) {
  for (let ring = MIN_ARRIVAL_DISTANCE_M; ring <= SEARCH_RADIUS_M; ring += SEARCH_STEP_M) {
    for (let offset = -ring; offset < ring; offset += SEARCH_STEP_M) {
      yield { x: start.x + ring, z: start.z + offset };
      yield { x: start.x - offset, z: start.z + ring };
      yield { x: start.x - ring, z: start.z - offset };
      yield { x: start.x + offset, z: start.z - ring };
    }
  }
}

/** An editor may have reused an ID while its object waited on the shelf, including for an unsupported model. */
export function shelfPlacementId(original: string, rawProps: unknown, shelf: readonly RoomLayoutProp[]): string {
  if (!Array.isArray(rawProps)) throw new TypeError("Unreadable office furniture");
  const existing = new Set(rawProps.map((item) => item?.id));
  if (!existing.has(original)) return original;
  for (const item of shelf) existing.add(item.id);
  for (let n = 1; ; ++n) {
    const id = `prop-shelf-${n}`;
    if (!existing.has(id)) return id;
  }
}

/** For an explicit shelf action, choose a clear spot close to the entrance or an available public table. */
export function placeFromShelf(layout: RoomLayout, item: RoomLayoutProp, people: readonly Position[]): RoomLayoutProp | null {
  const plan = movable(item);
  if (!plan || layout.props.length >= MAP_LIMITS.props || layout.props.some((other) => other.id === item.id)) return null;
  const start = layout.spawnPoint ?? { x: 0, z: 0 };
  const dimensions = layout.dimensions ?? DEFAULT_MAP_SIZE;
  if (plan.needsSupport) {
    const lookup = createRoomPropSupportIndex(layout.props);
    const above = layout.props.filter((prop) => prop.elevation).map(bounds);
    const tables = layout.props.filter((prop) => !!roomPropDefinition(prop.asset)?.supportsPlacement);
    const distance = (point: Position) => Math.hypot(point.x - start.x, point.z - start.z);
    tables.sort((a, b) => distance(a) - distance(b));
    const desks = layout.zones.filter((zone) => zone.kind === "private");
    return supported(
      plan.prop,
      tables.flatMap(tableSpots),
      lookup,
      above,
      (prop) => isPropInside(prop, dimensions) && !desks.some((zone) => touches(zone, bounds(prop))),
    );
  }
  const world = campusWorldFromConfig({ version: 1, layout });
  const occupied = [...layout.props.map(bounds), ...world.walls, ...layout.zones];
  const validation = { ...layout, people },
    index = createPropPlacementIndex(layout);
  for (const spot of spots(start)) {
    const prop = { ...plan.prop, ...spot },
      area = bounds(prop);
    if (!isPropInside(prop, dimensions) || touches(area, { ...start, width: 0, depth: 0 }, MIN_ARRIVAL_DISTANCE_M)) continue;
    if (occupied.some((other) => touches(area, other, CLEAR_SPACE_M)) || propPlacementIssue(prop, validation, index)) continue;
    if (!spawnProblem({ ...layout, props: [...layout.props, prop] })) return prop;
  }
  return null;
}
