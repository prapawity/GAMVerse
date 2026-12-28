import {
  PLAYER_RADIUS_M, WALK_GRID_STEP_M, blockWalkGrid, hasVoiceRoom, isPositionWalkable, isRoomPropBed, makeWalkGrid, roomPropCollisionClearanceRadius, roomPropCollisionFootprint,
  roomPropDefinition, roomPropSeatAnchors, roomPropSeatReference, walkGridAround, walkGridPosition, zoneAtWithExitMargin,
  type Blocker, type Position, type RoomLayoutProp, type RoomLayoutZone, type WalkGrid, type WorldConfig,
} from "@gammyverse/shared";
import type { RouteSearchSnapshot } from "./routeSearchProtocol.js";
import { approachInsideRoom } from "./seatRoom.js";
import { crosses } from "./straightWay.js";
import { findWalk, openGroundM2, type WalkEnd } from "./walkFinder.js";

/** Where a journey is meant to end. The room decides it; the worker only searches. */
export type JourneyGoal =
  | { kind: "place"; at: Position }
  /** At talking distance beside somebody who stands at this place. */
  | { kind: "beside"; at: Position }
  /** Free floor anywhere in a room. */
  | { kind: "room"; zoneId: string }
  /** The room supplies only restroom IDs this authenticated caller may enter. */
  | { kind: "restroom"; zoneIds: string[] }
  /** This seat, or with a room any free seat in it, or else free floor there. */
  | { kind: "seat"; seatId: string }
  | { kind: "seat-in-room"; zoneId: string };
export type JourneySearch = {
  goal: JourneyGoal;
  /** Where other people stand or are walking to. */
  taken: Position[];
  occupiedSeatIds: string[];
};
export type JourneyProblem = "outside" | "seat-taken" | "no-space" | "shut-in" | "no-way";
export type JourneyFound = { points: Position[]; destination: Position; propId?: string } | { points: null; reason: JourneyProblem };

/** Two people on one spot hide each other. */
export const PERSON_SPACING_M = 0.9;
/** The best distance for a talk: near enough for a face, far enough for two figures. */
const TALK_DISTANCE_M = 1.5;
const TALK_DISTANCE_MIN_M = 1.2;
const ALREADY_BESIDE_M = 2.5;
/** Outdoors nobody ends nearer than this to the edge of what a voice reaches. */
const VOICE_EDGE_M = 1;
/** The farthest from a person outdoors that a walk to them may end. Search and arrival ask this same limit. */
export const farthestTalkM = (world: Pick<WorldConfig, "proximityRadius">) => world.proximityRadius - VOICE_EDGE_M;
const PENALTY_PER_M = 2;
/** A visitor rather walks around the table than talk across it. */
const TALK_PENALTY_PER_M = 4;
/** How far a journey may end from a pressed place that is not free. */
const PLACE_REACH_M = 3;
const PLACE_REACH_MAX_M = 8;
const ROOM_EDGE_M = 0.35;
/** In a small room whoever comes may stand right at its edge, when there is no better spot. */
const TIGHT_ROOM_EDGE_M = 0.05;
/** A spot that is second best for a talk is worth a detour of this length, but not a walk through the room of somebody else. */
const LESS_GOOD_SPOT_PENALTY_M = 10;
/** A metre through the room of somebody else counts as this many, so walks go around it when they can. */
const FOREIGN_ROOM_COST = 10;
/** Less connected ground than this, and somebody is shut in. */
export const SHUT_IN_BELOW_M2 = 100;
const BED_PENALTY_M = 20;
const SECOND_CHOICE_PENALTY_M = 40;
const SEAT_CLEARANCE_M = 0.12;

type End = WalkEnd & { propId?: string };
type SearchMap = { grid: WalkGrid; costs: Uint8Array };
const mapsBySnapshot = new WeakMap<RouteSearchSnapshot, Map<number, SearchMap>>();

/** The grid of a map stays the same until the map changes, so it is made once for each size of traveller. */
function searchMap(snapshot: RouteSearchSnapshot, playerRadiusM: number): SearchMap {
  const maps = mapsBySnapshot.get(snapshot) ?? new Map<number, SearchMap>();
  mapsBySnapshot.set(snapshot, maps);
  let map = maps.get(playerRadiusM);
  if (!map) {
    const grid = makeWalkGrid({ ...snapshot.world, playerRadius: playerRadiusM });
    map = { grid, costs: new Uint8Array(grid.blocked.length) };
    for (const zone of snapshot.seatLayout?.zones ?? []) if (hasVoiceRoom(zone) || zone.kind === "restroom") fillZone(map.grid, map.costs, zone, FOREIGN_ROOM_COST);
    maps.set(playerRadiusM, map);
  }
  return map;
}

const voiceRooms = (snapshot: RouteSearchSnapshot) => (snapshot.seatLayout?.zones ?? []).filter(hasVoiceRoom);

function fillZone(grid: WalkGrid, table: Uint8Array, zone: RoomLayoutZone, value: number) {
  const first = { column: Math.ceil((zone.x - zone.width / 2) / WALK_GRID_STEP_M) - grid.minColumn, row: Math.ceil((zone.z - zone.depth / 2) / WALK_GRID_STEP_M) - grid.minRow };
  const last = { column: Math.floor((zone.x + zone.width / 2) / WALK_GRID_STEP_M) - grid.minColumn, row: Math.floor((zone.z + zone.depth / 2) / WALK_GRID_STEP_M) - grid.minRow };
  for (let row = Math.max(0, first.row); row <= Math.min(grid.rows - 1, last.row); row += 1) table.fill(value, row * grid.columns + Math.max(0, first.column), row * grid.columns + Math.min(grid.columns - 1, last.column) + 1);
}

/** Makes the grid of a new map ahead of the first search on it. */
export function prepareJourneys(snapshot: RouteSearchSnapshot) { searchMap(snapshot, snapshot.world.playerRadius); }

/** Finds the walk for one journey. `world` carries what belongs to this traveller: size, parked cars and locked rooms. */
export function searchJourney(snapshot: RouteSearchSnapshot, world: WorldConfig, start: Position, search: JourneySearch): JourneyFound {
  const map = searchMap(snapshot, world.playerRadius);
  const grid: WalkGrid = { ...map.grid, blocked: map.grid.blocked.slice() };
  const moving = [...new Set([...world.dynamicCollisionGrid?.cells.values() ?? []].flat())];
  blockWalkGrid(grid, moving, world.playerRadius, world.excludedVehiclePropId);
  blockWalkGrid(grid, world.accessOverlay ?? [], world.playerRadius);
  const walkable = (at: Position) => isPositionWalkable(at, world);

  const zones = voiceRooms(snapshot);
  const goalRoom = roomOfGoal(search.goal, snapshot, zones);
  if (search.goal.kind === "place" && !insideMap(search.goal.at, world)) return { points: null, reason: "outside" };
  const ends = endsOf(search, { start, snapshot, grid, world, zones, goalRoom });
  if (!ends.length) return { points: null, reason: search.goal.kind === "seat" && search.occupiedSeatIds.includes(search.goal.seatId) ? "seat-taken" : "no-space" };

  const costs = map.costs.slice();
  if (search.goal.kind === "restroom") {
    const ids = new Set(search.goal.zoneIds);
    for (const zone of snapshot.seatLayout?.zones ?? []) if (zone.kind === "restroom" && ids.has(zone.id)) fillZone(grid, costs, zone, 0);
  }
  for (const room of [zoneAtWithExitMargin(start, zones), goalRoom]) if (room) fillZone(grid, costs, room, 0);
  const closed = openGroundM2(grid, start, walkable, SHUT_IN_BELOW_M2) < SHUT_IN_BELOW_M2;
  const walk = findWalk({ grid, start, ends, walkable, costs });
  if (!walk) return { points: null, reason: closed ? "shut-in" : "no-way" };
  const end = ends[walk.endIndex]!;
  return { points: walk.points, destination: { x: end.at.x, z: end.at.z }, ...(end.propId ? { propId: end.propId } : {}) };
}

const insideMap = (at: Position, world: WorldConfig) => Math.abs(at.x) <= world.width / 2 && Math.abs(at.z) <= world.depth / 2;
const distance = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.z - b.z);

function roomOfGoal(goal: JourneyGoal, snapshot: RouteSearchSnapshot, zones: RoomLayoutZone[]): RoomLayoutZone | null {
  if (goal.kind === "restroom") return null;
  if (goal.kind === "place" || goal.kind === "beside") return zoneAtWithExitMargin(goal.at, zones);
  if (goal.kind !== "seat") return zones.find(zone => zone.id === goal.zoneId) ?? null;
  const prop = snapshot.seatLayout?.props.find(item => roomPropSeatReferences(item).includes(goal.seatId));
  return prop ? zoneAtWithExitMargin(prop, zones) : null;
}

const roomPropSeatReferences = (prop: RoomLayoutProp) => {
  const definition = roomPropDefinition(prop.asset);
  return definition?.interaction === "sit" ? roomPropSeatAnchors(prop, definition).map(anchor => roomPropSeatReference(prop.id, anchor.index)) : [];
};

type EndSearch = { start: Position; snapshot: RouteSearchSnapshot; grid: WalkGrid; world: WorldConfig; zones: RoomLayoutZone[]; goalRoom: RoomLayoutZone | null };

function endsOf({ goal, taken, occupiedSeatIds }: JourneySearch, context: EndSearch): End[] {
  const { snapshot, goalRoom } = context;
  if (goal.kind === "restroom") {
    const ids = new Set(goal.zoneIds);
    return (snapshot.seatLayout?.zones ?? []).filter(zone => zone.kind === "restroom" && ids.has(zone.id))
      .flatMap(zone => roomEnds(zone, taken, context).map(end => ({ ...end, penaltyM: 0 })));
  }
  if (goal.kind === "place") return placeEnds(goal.at, taken, context);
  if (goal.kind === "beside") return besideEnds(goal.at, taken, context);
  if (goal.kind === "seat") return seatEnds((snapshot.seatLayout?.props ?? []).filter(prop => roomPropSeatReferences(prop).includes(goal.seatId)), goalRoom, new Set(occupiedSeatIds), context).filter(end => end.propId === goal.seatId);
  if (!goalRoom) return [];
  const props = (snapshot.seatLayout?.props ?? []).filter(prop => insideZone(prop, goalRoom, 0));
  const floor = roomEnds(goalRoom, taken, context), seats = seatEnds(props, goalRoom, new Set(occupiedSeatIds), context);
  // The floor of a small room can be full while a chair is free, and the other way round.
  const [first, second] = goal.kind === "room" ? [floor, seats] : [seats, floor];
  return [...first, ...second.map(end => ({ ...end, penaltyM: end.penaltyM + SECOND_CHOICE_PENALTY_M }))];
}

const insideZone = (at: Position, zone: RoomLayoutZone, insetM: number) => Math.abs(at.x - zone.x) <= zone.width / 2 - insetM && Math.abs(at.z - zone.z) <= zone.depth / 2 - insetM;

/** Free grid points within reach of a place and in the same room as it, or outdoors like it, and clear of other people. */
function freePoints(around: Position, reachM: number, taken: readonly Position[], { grid, zones }: EndSearch, room: RoomLayoutZone | null, spacingM = PERSON_SPACING_M, edgeM = ROOM_EDGE_M): Position[] {
  const near = taken.filter(person => distance(person, around) < reachM + spacingM);
  const otherRooms = room ? [] : zones.filter(zone => insideZone(around, zone, -reachM));
  const points: Position[] = [];
  for (const point of walkGridAround(grid, around, Math.ceil(reachM / WALK_GRID_STEP_M))) {
    if (grid.blocked[point]) continue;
    const at = walkGridPosition(grid, point);
    if (distance(at, around) > reachM || (room ? !insideZone(at, room, edgeM) : otherRooms.some(zone => insideZone(at, zone, 0)))) continue;
    if (near.every(person => distance(person, at) >= spacingM)) points.push(at);
  }
  return points;
}

function placeEnds(at: Position, taken: readonly Position[], context: EndSearch): End[] {
  const room = zoneAtWithExitMargin(at, context.zones);
  if (isPositionWalkable(at, context.world) && taken.every(person => distance(person, at) >= PERSON_SPACING_M)) return [{ at: { x: at.x, z: at.z }, penaltyM: 0 }];
  const walls = wallsNear(at, PLACE_REACH_MAX_M, context.snapshot.world).filter(wall => !wallBetween(at, at, [wall]));
  for (const reachM of [PLACE_REACH_M, PLACE_REACH_MAX_M]) {
    const points = freePoints(at, reachM, taken, context, room, PERSON_SPACING_M, 0).filter(point => room || !wallBetween(at, point, walls));
    if (points.length) return points.map(point => ({ at: point, penaltyM: distance(point, at) * PENALTY_PER_M * 2 }));
  }
  return [];
}

function besideEnds(person: Position, taken: readonly Position[], context: EndSearch): End[] {
  const { start, zones, snapshot } = context;
  const room = zoneAtWithExitMargin(person, zones);
  const talk = snapshot.world.voiceFullVolumeRadius;
  // Everybody in a room hears each other, so any place in it will do. Outdoors the voice decides how far away one may stand.
  const reaches = room ? [Math.hypot(room.width, room.depth)] : [talk, farthestTalkM(snapshot.world)];
  const walls = room ? [] : wallsNear(person, reaches.at(-1)!, snapshot.world);
  // Whoever already stands beside the person stays there.
  const apartM = distance(start, person);
  if (apartM >= PERSON_SPACING_M && apartM <= ALREADY_BESIDE_M && zoneAtWithExitMargin(start, zones)?.id === room?.id && !wallBetween(person, start, walls)) return [{ at: start, penaltyM: 0 }];
  const talkEnds = (reachM: number, edgeM: number): End[] => freePoints(person, reachM, taken, context, room, PERSON_SPACING_M, edgeM).filter(point => !wallBetween(person, point, walls)).map(point => {
    const apart = distance(point, person), edge = room && !insideZone(point, room, ROOM_EDGE_M);
    return { at: point, penaltyM: Math.abs(apart - TALK_DISTANCE_M) * TALK_PENALTY_PER_M + (apart < TALK_DISTANCE_MIN_M ? LESS_GOOD_SPOT_PENALTY_M : 0) + (edge ? 2 * LESS_GOOD_SPOT_PENALTY_M : 0) };
  });
  // All spots compete: the best one may lie behind furniture where nobody can walk.
  if (room) return talkEnds(reaches[0]!, TIGHT_ROOM_EDGE_M);
  for (const reachM of reaches) {
    const ends = talkEnds(reachM, ROOM_EDGE_M);
    if (ends.length) return ends;
  }
  return [];
}

/** Free floor of a room. A metre nearer to the middle is worth more than the metre walked for it, or everybody would stop in the doorway. */
function roomEnds(room: RoomLayoutZone, taken: readonly Position[], context: EndSearch): End[] {
  return freePoints(room, Math.hypot(room.width, room.depth) / 2, taken, context, room, PERSON_SPACING_M, TIGHT_ROOM_EDGE_M)
    .map(at => ({ at, penaltyM: distance(at, room) * PENALTY_PER_M + (insideZone(at, room, ROOM_EDGE_M) ? 0 : LESS_GOOD_SPOT_PENALTY_M) }));
}

/** The places beside each free seat from where somebody sits down on it. */
function seatEnds(props: readonly RoomLayoutProp[], room: RoomLayoutZone | null, occupied: ReadonlySet<string>, { world }: EndSearch): End[] {
  const ends: End[] = [];
  for (const prop of props) {
    const definition = roomPropDefinition(prop.asset);
    if (definition?.interaction !== "sit") continue;
    const footprint = roomPropCollisionFootprint({ ...prop, rotation: 0 });
    const clearanceM = roomPropCollisionClearanceRadius(prop, world.playerRadius) + SEAT_CLEARANCE_M;
    const halfWidth = footprint.width / 2 + clearanceM, halfDepth = footprint.depth / 2 + clearanceM;
    const cos = Math.cos(prop.rotation), sin = Math.sin(prop.rotation);
    const penaltyM = (isRoomPropBed(prop.asset) ? BED_PENALTY_M : 0) + (room ? distance(prop, room) : 0);
    for (const anchor of roomPropSeatAnchors(prop, definition)) {
      const propId = roomPropSeatReference(prop.id, anchor.index);
      if (occupied.has(propId)) continue;
      for (const side of [{ x: anchor.localX, z: -halfDepth }, { x: anchor.localX, z: halfDepth }, { x: -halfWidth, z: anchor.localZ }, { x: halfWidth, z: anchor.localZ }]) {
        const at = { x: prop.x + side.x * cos + side.z * sin, z: prop.z - side.x * sin + side.z * cos };
        if ((!room || approachInsideRoom(at, room, PLAYER_RADIUS_M)) && isPositionWalkable(at, world)) ends.push({ at, penaltyM, propId });
      }
    }
  }
  return ends;
}

/** Walls, water and steps near a place. They separate people who stand within reach of each other. */
function wallsNear(at: Position, reachM: number, world: WorldConfig): Blocker[] {
  return world.walls.filter(wall => Math.abs(wall.x - at.x) <= wall.width / 2 + reachM && Math.abs(wall.z - at.z) <= wall.depth / 2 + reachM);
}

const wallBetween = (from: Position, to: Position, walls: readonly Blocker[]) => walls.some(wall => crosses(from, to, wall));
