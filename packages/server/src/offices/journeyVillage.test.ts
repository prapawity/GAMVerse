import assert from "node:assert/strict";
import test from "node:test";
import { WALK_GRID_STEP_M, campusWorldFromConfig, generateVillage, hasVoiceRoom, isPositionWalkable, makeWalkGrid, roomPropSeatReference, walkGridAround, walkGridPosition, zoneAtWithExitMargin, type Position, type RoomLayoutZone, type WorldConfig } from "@gammyverse/shared";
import { farthestTalkM, PERSON_SPACING_M, searchJourney, type JourneyFound, type JourneyGoal } from "./journeySearch.js";
import { restrictedZoneWorld } from "./privateMovement.js";
import { walkAlong } from "./routeProgress.js";
import type { RouteSearchSnapshot } from "./routeSearchProtocol.js";

/** The village that Create office makes for ten teams of ten people. */
const { layout } = generateVillage({ teamCount: 10, peoplePerTeam: 10, seed: 1 });
const world = campusWorldFromConfig({ version: 1, layout });
const snapshot: RouteSearchSnapshot = { roomId: "village", revision: 1, world, seatLayout: { props: layout.props, zones: layout.zones } };
const rooms = layout.zones.filter(hasVoiceRoom);
const distance = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.z - b.z);
const roomAt = (at: Position) => zoneAtWithExitMargin(at, layout.zones)?.id ?? null;

const grid = makeWalkGrid(world);
const freePlaces = Array.from(grid.blocked.keys()).filter(point => !grid.blocked[point]).map(point => walkGridPosition(grid, point));
const inside = (zone: RoomLayoutZone) => freePlaces.filter(at => Math.abs(at.x - zone.x) < zone.width / 2 - 0.3 && Math.abs(at.z - zone.z) < zone.depth / 2 - 0.3);
/** Ground that hangs together with the square. The gaps in the wood at the edge of the map are closed: nobody can be there. */
const together = new Set<number>(), toVisit = [[...walkGridAround(grid, layout.spawnPoint!, 1)].find(point => !grid.blocked[point])!];
while (toVisit.length) {
  const point = toVisit.pop()!;
  if (grid.blocked[point] || together.has(point)) continue;
  together.add(point);
  const column = point % grid.columns;
  if (column > 0) toVisit.push(point - 1);
  if (column < grid.columns - 1) toVisit.push(point + 1);
  if (point >= grid.columns) toVisit.push(point - grid.columns);
  if (point < grid.blocked.length - grid.columns) toVisit.push(point + grid.columns);
}
/** Every tenth metre of open ground: lanes, gardens and squares. */
const outdoors = [...together].sort((a, b) => a - b).map(point => walkGridPosition(grid, point)).filter(at => at.x % 10 === 0 && at.z % 5 === 0).filter(at => roomAt(at) === null);
const placesIn = (kind: RoomLayoutZone["kind"]) => rooms.filter(room => room.kind === kind).map(room => { const free = inside(room); return free[Math.floor(free.length / 2)]!; });
const desks = placesIn("private"), meetingRooms = placesIn("meeting"), square = layout.spawnPoint!;
const gardens = outdoors.filter(at => rooms.every(room => Math.abs(at.x - room.x) > room.width / 2 + 3 || Math.abs(at.z - room.z) > room.depth / 2 + 3));

const search = (start: Position, goal: JourneyGoal, more: { taken?: Position[]; world?: WorldConfig } = {}) => searchJourney(snapshot, more.world ?? world, start, { goal, taken: more.taken ?? [], occupiedSeatIds: [] });

function walkTo(start: Position, found: JourneyFound, where: string, visit: (at: Position) => void = () => {}) {
  assert.ok(found.points, `${where}: ${found.points ? "" : (found as { reason: string }).reason}`);
  const route = { points: found.points, index: 0 }, fast = { ...world, movementSpeed: 15 };
  let at = start;
  for (let tick = 0; tick < 1200; tick += 1) {
    const step = walkAlong(route, at, 0.05, fast);
    assert.ok(!step.heldUp, `${where}: held up at ${step.position.x}, ${step.position.z}`);
    at = step.position; visit(at);
    if (step.arrived) break;
  }
  assert.ok(distance(at, found.destination) < 0.05, `${where}: ended ${distance(at, found.destination)} m away`);
  return at;
}

test("the village has desks, meeting rooms, gardens and a square to test with", () => {
  assert.deepEqual([desks.length, meetingRooms.length], [100, 17]);
  assert.ok(together.size > 0.95 * freePlaces.length, `only ${together.size} of ${freePlaces.length} free places can be reached`);
  assert.ok(gardens.length >= 20, `${gardens.length} gardens`);
  assert.equal(WALK_GRID_STEP_M, 0.25);
});

test("Go to ends at talking distance for every desk, meeting room and garden, from a desk, a meeting room, a garden and the square", () => {
  // Each person is visited from a desk, a meeting room, a garden and the square, and the origins change from person to person.
  let longestTalkM = 0, longestTalk = "", talks = 0, across = 0;
  for (const [index, person] of [...desks, ...meetingRooms, ...gardens, square].entries()) for (const origins of [desks, meetingRooms, gardens, [square]]) {
    const start = origins[(index * 7 + 3) % origins.length]!;
    if (distance(start, person) < 0.5) continue;
    const where = `person ${index} at ${person.x}, ${person.z} from ${start.x}, ${start.z}`;
    const at = walkTo(start, search(start, { kind: "beside", at: person }, { taken: [person] }), where);
    assert.equal(roomAt(at), roomAt(person), `${where}: in another room, so nobody hears the other`);
    assert.ok(distance(at, person) >= PERSON_SPACING_M - 0.05, `${where}: on top of the person`);
    talks += 1;
    // Outdoors a wall or water beside the person may leave only a place farther off, but always within hearing.
    if (roomAt(person) === null && distance(at, person) > 3) { across += 1; assert.ok(distance(at, person) <= farthestTalkM(world), `${where}: out of hearing`); continue; }
    if (distance(at, person) > longestTalkM) { longestTalkM = distance(at, person); longestTalk = where; }
  }
  assert.ok(across < 0.02 * talks, `${across} of ${talks} talks are farther than 3 m`);
  assert.ok(longestTalkM <= 3, `the farthest talk is ${longestTalkM} m apart: ${longestTalk}`);
});

test("people who come one after another each get a place of their own", () => {
  for (const person of [meetingRooms[14]!, square]) {
    const taken = [person];
    for (let guest = 0; guest < 5; guest += 1) {
      const found = search(gardens[guest]!, { kind: "beside", at: person }, { taken });
      const at = walkTo(gardens[guest]!, found, `guest ${guest}`);
      for (const other of taken) assert.ok(distance(at, other) >= PERSON_SPACING_M - 0.05, `guest ${guest} stands on somebody`);
      assert.equal(roomAt(at), roomAt(person));
      taken.push(at);
    }
  }
});

test("a walk never enters a locked room, and a person in one is not reached", () => {
  const locked = rooms.filter((_, index) => index % 3 === 0);
  const closed = restrictedZoneWorld(world, locked);
  const lockedIds = new Set(locked.map(room => room.id));
  let walked = 0;
  for (const person of [...desks, ...meetingRooms]) {
    const start = gardens[walked % gardens.length]!, found = search(start, { kind: "beside", at: person }, { taken: [person], world: closed });
    if (lockedIds.has(roomAt(person)!)) { assert.deepEqual(found, { points: null, reason: "no-space" }); continue; }
    walkTo(start, found, `person at ${person.x}, ${person.z}`, at => assert.ok(!lockedIds.has(roomAt(at) ?? ""), "inside a locked room"));
    walked += 1;
  }
  assert.ok(walked > 60);
});

test("walks go around the desks of other people, except where a hall has no other way in", () => {
  let foreignM = 0, longestM = 0;
  for (const [index, person] of desks.entries()) {
    const start = desks[(index + 37) % desks.length]!, own = new Set([roomAt(start), roomAt(person), null]);
    let last = start, metres = 0;
    walkTo(start, search(start, { kind: "beside", at: person }, { taken: [person] }), `desk ${index}`, at => { if (!own.has(roomAt(at))) metres += distance(at, last); last = at; });
    foreignM += metres; longestM = Math.max(longestM, metres);
  }
  assert.ok(foreignM / desks.length < 0.4, `${foreignM / desks.length} m through other rooms per walk`);
  assert.ok(longestM < 4, `${longestM} m through other rooms in one walk`);
});

test("walking to the own desk ends on the chair, and a pressed table ends beside it", () => {
  for (const room of rooms.filter(item => item.kind === "private")) {
    const found = search(square, { kind: "seat-in-room", zoneId: room.id });
    walkTo(square, found, room.name);
    assert.ok(found.points && found.propId, `${room.name}: no chair`);
  }
  for (const room of rooms.filter(item => item.kind === "meeting")) {
    const table = layout.props.find(prop => prop.collision && Math.abs(prop.x - room.x) < room.width / 2 && Math.abs(prop.z - room.z) < room.depth / 2)!;
    assert.ok(!isPositionWalkable(table, world));
    const at = walkTo(square, search(square, { kind: "place", at: table }), room.name);
    assert.equal(roomAt(at), room.id);
    assert.ok(distance(at, table) < 3);
  }
  assert.deepEqual(search(square, { kind: "place", at: { x: 500, z: 0 } }), { points: null, reason: "outside" });
});

test("four people find a place in the small room at the table of a small team", () => {
  // Two sit already. The room is as narrow as its chairs, so the others may stand right at its edge or take a free chair.
  const small = generateVillage({ teamCount: 24, peoplePerTeam: 3, seed: 1 }).layout, smallWorld = campusWorldFromConfig({ version: 1, layout: small });
  const smallSnapshot: RouteSearchSnapshot = { roomId: "small", revision: 1, world: smallWorld, seatLayout: { props: small.props, zones: small.zones } };
  const smallGrid = makeWalkGrid(smallWorld), from = walkGridPosition(smallGrid, [...walkGridAround(smallGrid, small.spawnPoint!, 3)].find(point => !smallGrid.blocked[point])!);
  for (const table of small.zones.filter(zone => /^team-\d+-table$/.test(zone.id))) {
    const chairs = small.props.filter(prop => prop.asset.includes("chair") && Math.abs(prop.x - table.x) < table.width / 2 && Math.abs(prop.z - table.z) < table.depth / 2);
    const taken: Position[] = chairs.slice(0, 2).map(({ x, z }) => ({ x, z })), occupiedSeatIds = chairs.slice(0, 2).map(chair => roomPropSeatReference(chair.id, 0));
    for (const person of ["third", "fourth"]) {
      const found = searchJourney(smallSnapshot, smallWorld, from, { goal: { kind: "room", zoneId: table.id }, taken, occupiedSeatIds });
      assert.ok(found.points, `${table.id}: no place for the ${person} person`);
      if (found.propId) occupiedSeatIds.push(found.propId);
      taken.push(found.destination);
    }
  }
});
