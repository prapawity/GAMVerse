import { overlapsBlocker, type Position } from "./index.js";
import { PLAYER_RADIUS_M } from "./playerScale.js";
import { roomPropCollisionClearanceRadius, roomPropCollisionFootprint, roomPropDefinition, type RoomLayout, type RoomLayoutProp } from "./roomLayout.js";
import { isRoomWallProp } from "./roomWallProps.js";

// Placement rules for props in the editor (phase 2 of "2D layering and prop placement", PROJECT_DOCS.md). The editor
// checks a ghost before placing it, and the server checks changed props again on save, so both use this one module.

/** Why a prop cannot go where it is, or null when it can. */
export type PropPlacementIssue = "overlap" | "door" | "wall" | "outside" | "person";

/** The prop a placement would overlap, when the issue is "overlap" (for a message that names it). */
export function overlappingProp(prop: RoomLayoutProp, props: readonly RoomLayoutProp[]): RoomLayoutProp | undefined {
  if (!isFloorBlocker(prop)) return undefined;
  const rect = footprint(prop);
  return props.find((other) => other.id !== prop.id && isFloorBlocker(other) && overlaps(rect, footprint(other)));
}

export const PROP_PLACEMENT_ISSUE_LABEL: Record<PropPlacementIssue, string> = {
  overlap: "Overlaps another prop",
  door: "Blocks a doorway (keep 1 m clear)",
  wall: "Crosses a wall",
  outside: "Sticks out of its room",
  person: "Somebody is standing here. Choose another place",
};

/** Clear zone kept on each side of a door, in metres. */
export const DOOR_CLEARANCE_M = 1;
/** Overlaps thinner than this are touching, not overlapping. */
const TOUCH_TOLERANCE_M = 0.02;
const FLAT_MAX_HEIGHT_M = 0.08;

type Rect = { left: number; right: number; top: number; bottom: number };
const overlaps = (a: Rect, b: Rect) => a.left < b.right - TOUCH_TOLERANCE_M && b.left < a.right - TOUCH_TOLERANCE_M && a.top < b.bottom - TOUCH_TOLERANCE_M && b.top < a.bottom - TOUCH_TOLERANCE_M;

function footprint(prop: Pick<RoomLayoutProp, "x" | "z" | "width" | "depth" | "rotation" | "asset">): Rect {
  const { width, depth } = roomPropCollisionFootprint(prop);
  return { left: prop.x - width / 2, right: prop.x + width / 2, top: prop.z - depth / 2, bottom: prop.z + depth / 2 };
}

/** Rugs, floor tiles and other flat ground cover: free to overlap, never blocking. */
function isGroundCover(prop: Pick<RoomLayoutProp, "asset">) {
  const definition = roomPropDefinition(prop.asset);
  return !definition || definition.group === "Floor tiles" || definition.height <= FLAT_MAX_HEIGHT_M;
}

/** Props that stand on the floor and block: the ones the overlap and door rules apply to. */
function isFloorBlocker(prop: RoomLayoutProp) {
  return prop.collision && !(prop.elevation ?? 0) && !isGroundCover(prop) && !isRoomWallProp(prop);
}

/**
 * Checks one prop against the layout (the prop itself, by id, is ignored). Supported tabletop items and wall-mounted
 * items are always allowed here: their own rules (support surface, wall height) are checked elsewhere.
 */
type PlacementLayout = Pick<RoomLayout, "props" | "walls" | "doors" | "zones"> & {
  /** Where people stand now. Whoever does not know leaves it out; the server knows. */
  people?: readonly Position[];
};

/** True when somebody at this place could not move any more with the thing there: the same rule as for walking. */
function standsOnPerson(prop: RoomLayoutProp, people: readonly Position[]) {
  if (!isRoomWallProp(prop) && (!prop.collision || (prop.elevation ?? 0) > 0)) return false;
  const blocker = { x: prop.x, z: prop.z, ...roomPropCollisionFootprint(prop) };
  const radiusM = isRoomWallProp(prop) ? PLAYER_RADIUS_M : roomPropCollisionClearanceRadius(prop);
  return people.some(({ x, z }) => overlapsBlocker(x, z, blocker, radiusM));
}

/** Rectangles a placement check compares against, built once per layout instead of once per prop. */
export type PropPlacementIndex = {
  walls: Rect[];
  doorClearances: Rect[];
  blockers: { id: string; rect: Rect }[];
};

function wallRect(wall: RoomLayout["walls"][number]): Rect {
  const half = wall.length / 2, t = wall.thickness / 2;
  return wall.axis === "horizontal"
    ? { left: wall.x - half, right: wall.x + half, top: wall.z - t, bottom: wall.z + t }
    : { left: wall.x - t, right: wall.x + t, top: wall.z - half, bottom: wall.z + half };
}

export function createPropPlacementIndex(layout: PlacementLayout): PropPlacementIndex {
  const wallsById = new Map(layout.walls.map((wall) => [wall.id, wall]));
  const doorClearances: Rect[] = [];
  for (const door of layout.doors) {
    const wall = wallsById.get(door.wallId);
    if (!wall) continue;
    const horizontal = wall.axis === "horizontal";
    const at = (horizontal ? wall.x : wall.z) + door.offset;
    doorClearances.push(horizontal
      ? { left: at - door.width / 2, right: at + door.width / 2, top: wall.z - DOOR_CLEARANCE_M, bottom: wall.z + DOOR_CLEARANCE_M }
      : { left: wall.x - DOOR_CLEARANCE_M, right: wall.x + DOOR_CLEARANCE_M, top: at - door.width / 2, bottom: at + door.width / 2 });
  }
  return {
    walls: layout.walls.map(wallRect),
    doorClearances,
    blockers: layout.props.filter(isFloorBlocker).map((prop) => ({ id: prop.id, rect: footprint(prop) })),
  };
}

export function propPlacementIssue(prop: RoomLayoutProp, layout: PlacementLayout, index: PropPlacementIndex = createPropPlacementIndex(layout)): PropPlacementIssue | null {
  if (layout.people?.length && standsOnPerson(prop, layout.people)) return "person";
  const definition = roomPropDefinition(prop.asset);
  if ((prop.elevation ?? 0) > 0 || definition?.wallMounted || isRoomWallProp(prop)) return null;
  const rect = footprint(prop);
  // Non-blocking props (rugs, privacy dividers) may run up to and under walls; blockers may not cross them.
  const crossesWall = index.walls.some((wall) => overlaps(rect, wall));
  if (prop.collision && crossesWall) return "wall";
  // An area without walls, such as a garden or an open meeting corner, has no inside to stick out of.
  const room = crossesWall && layout.zones.find((zone) => Math.abs(prop.x - zone.x) <= zone.width / 2 && Math.abs(prop.z - zone.z) <= zone.depth / 2);
  if (room && (rect.left < room.x - room.width / 2 - TOUCH_TOLERANCE_M || rect.right > room.x + room.width / 2 + TOUCH_TOLERANCE_M
    || rect.top < room.z - room.depth / 2 - TOUCH_TOLERANCE_M || rect.bottom > room.z + room.depth / 2 + TOUCH_TOLERANCE_M)) return "outside";
  if (!isFloorBlocker(prop)) return null;
  if (index.doorClearances.some((clear) => overlaps(rect, clear))) return "door";
  for (const other of index.blockers) if (other.id !== prop.id && overlaps(rect, other.rect)) return "overlap";
  return null;
}

/** Grid steps tried for a duplicate, nearest first: right, down, left, up, then two steps out, up to 4 m. */
const DUPLICATE_OFFSETS_M: ReadonlyArray<readonly [number, number]> = [1, 2, 3, 4].flatMap((step) => [[step, 0], [0, step], [-step, 0], [0, -step]] as const);

/** Where a copy of `prop` can go: the nearest grid step that passes the placement rules, or null when none within 4 m. */
export function duplicatePosition(prop: RoomLayoutProp, layout: Pick<RoomLayout, "props" | "walls" | "doors" | "zones">): { x: number; z: number } | null {
  const step = Math.max(1, Math.ceil(Math.max(prop.width, prop.depth)));
  for (const [dx, dz] of DUPLICATE_OFFSETS_M) {
    const candidate = { ...prop, id: `${prop.id}~copy`, x: prop.x + dx * step, z: prop.z + dz * step };
    if (!propPlacementIssue(candidate, layout)) return { x: candidate.x, z: candidate.z };
  }
  return null;
}

/**
 * Positions for a row of copies of `prop`, one footprint step apart towards (dirX, dirZ) (each -1, 0 or 1). Stops at
 * the first spot that breaks a placement rule, so a row never runs through a wall or a doorway. Copies already placed
 * count for the next one.
 */
export function rowPositions(prop: RoomLayoutProp, layout: Pick<RoomLayout, "props" | "walls" | "doors" | "zones">, count: number, dirX: number, dirZ: number): Array<{ x: number; z: number }> {
  const { width, depth } = roomPropCollisionFootprint(prop);
  const stepX = Math.max(1, Math.ceil(width)), stepZ = Math.max(1, Math.ceil(depth));
  const placed: RoomLayoutProp[] = [];
  const positions: Array<{ x: number; z: number }> = [];
  for (let i = 1; i <= count; i += 1) {
    const candidate = { ...prop, id: `${prop.id}~row${i}`, x: prop.x + dirX * stepX * i, z: prop.z + dirZ * stepZ * i };
    if (propPlacementIssue(candidate, { ...layout, props: [...layout.props, ...placed] })) break;
    placed.push(candidate);
    positions.push({ x: candidate.x, z: candidate.z });
  }
  return positions;
}

/** How far a newly placed seat looks for a table, desk or counter to face. */
const SEAT_FACE_TABLE_RANGE_M = 1.8;

/**
 * Rotation for a seat placed at (x, z) so it faces the nearest table, desk or counter within reach (seats face -z at
 * rotation 0), snapped to quarter turns; null when it is not a seat or nothing is near.
 */
export function seatFacingRotation(prop: Pick<RoomLayoutProp, "asset" | "x" | "z">, props: readonly RoomLayoutProp[]): number | null {
  const definition = roomPropDefinition(prop.asset);
  if (definition?.interaction !== "sit" || /bed/i.test(`${prop.asset} ${definition.label}`)) return null;
  let best: RoomLayoutProp | undefined, bestDistance = SEAT_FACE_TABLE_RANGE_M;
  for (const other of props) {
    if (roomPropDefinition(other.asset)?.supportsPlacement !== "tabletop" || (other.elevation ?? 0) > 0) continue;
    const { width, depth } = roomPropCollisionFootprint(other);
    const gap = Math.hypot(Math.max(0, Math.abs(prop.x - other.x) - width / 2), Math.max(0, Math.abs(prop.z - other.z) - depth / 2));
    if (gap < bestDistance) { bestDistance = gap; best = other; }
  }
  if (!best) return null;
  const { width, depth } = roomPropCollisionFootprint(best);
  // Face across the table's nearest edge, not its centre, so a chair at the end of a long table faces along it.
  const dx = prop.x < best.x - width / 2 ? 1 : prop.x > best.x + width / 2 ? -1 : 0;
  const dz = dx !== 0 ? 0 : prop.z < best.z ? 1 : -1;
  return Math.atan2(-dx, -dz) + 0; // + 0 turns -0 into 0
}

/** Free space a person needs to step into a seat: one side of the seat must be clear for this depth. */
const SEAT_ACCESS_M = 0.6;

/** True when every side of a seat is blocked by props or walls, so nobody can walk up and sit. */
export function seatUnreachable(prop: RoomLayoutProp, layout: Pick<RoomLayout, "props" | "walls" | "doors" | "zones">): boolean {
  if (roomPropDefinition(prop.asset)?.interaction !== "sit") return false;
  const seat = footprint(prop);
  const half = SEAT_ACCESS_M / 2;
  const cx = (seat.left + seat.right) / 2, cz = (seat.top + seat.bottom) / 2;
  const probes: Rect[] = [
    { left: cx - half, right: cx + half, top: seat.top - SEAT_ACCESS_M, bottom: seat.top },
    { left: cx - half, right: cx + half, top: seat.bottom, bottom: seat.bottom + SEAT_ACCESS_M },
    { left: seat.left - SEAT_ACCESS_M, right: seat.left, top: cz - half, bottom: cz + half },
    { left: seat.right, right: seat.right + SEAT_ACCESS_M, top: cz - half, bottom: cz + half },
  ];
  const blockers = layout.props.filter((other) => other.id !== prop.id && isFloorBlocker(other)).map(footprint);
  const walls = layout.walls.map((wall) => {
    const h = wall.length / 2, t = wall.thickness / 2;
    return wall.axis === "horizontal" ? { left: wall.x - h, right: wall.x + h, top: wall.z - t, bottom: wall.z + t } : { left: wall.x - t, right: wall.x + t, top: wall.z - h, bottom: wall.z + h };
  });
  return probes.every((probe) => [...blockers, ...walls].some((rect) => overlaps(probe, rect)));
}
