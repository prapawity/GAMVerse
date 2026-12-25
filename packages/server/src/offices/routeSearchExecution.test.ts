import assert from "node:assert/strict";
import test from "node:test";
import { makeBlockerGrid, ROOM_PROP_CATALOG, WORLD, roomPropSeatAnchors, roomPropSeatReference, type RoomLayoutProp, type RoomLayoutZone } from "@gammyverse/shared";
import { executeRouteSearch } from "./routeSearchExecution.js";
import type { JourneySearch } from "./journeySearch.js";
import type { RouteSearchRequest, RouteSearchSnapshot } from "./routeSearchProtocol.js";

const chairDefinition = ROOM_PROP_CATALOG.find(item => item.asset === "vx-chair-compact-wood-oak")!;
const zone: RoomLayoutZone = { id: "desk", kind: "private", name: "Desk", x: 0, z: 0, width: 10, depth: 10, color: "#ffffff" };
const bench: RoomLayoutProp = { id: "bench", asset: chairDefinition.asset, x: 0, z: 0, width: 3, depth: 1, rotation: 0, collision: false };
const EVERYWHERE = { x: 0, z: 0, width: 20, depth: 20 };
const snapshot: RouteSearchSnapshot = {
  roomId: "room", revision: 1,
  world: { ...WORLD, width: 20, depth: 20, walls: [], obstacles: [], collisionGrid: undefined },
  seatLayout: { props: [bench], zones: [zone] },
};
const request = (journey: Partial<JourneySearch> = {}, more: Partial<RouteSearchRequest> = {}): RouteSearchRequest => ({
  roomId: "room", sessionId: "session", requestId: "search", revision: 1, start: { x: 0, z: -4 }, priority: "interactive",
  journey: { goal: { kind: "seat-in-room", zoneId: zone.id }, taken: [], occupiedSeatIds: [], ...journey }, ...more,
});
const everySeat = (prop: RoomLayoutProp) => roomPropSeatAnchors(prop, chairDefinition).map(anchor => roomPropSeatReference(prop.id, anchor.index));

test("the way home ends at a free seat, else on free floor, and respects locked rooms and parked cars", () => {
  const seated = executeRouteSearch(snapshot, request());
  assert.ok(everySeat(bench).includes(seated.propId!)); assert.ok(seated.points?.length);
  const full = executeRouteSearch(snapshot, request({ occupiedSeatIds: everySeat(bench) }));
  assert.equal(full.propId, undefined, "a taken seat is not given twice");
  assert.ok(full.destination, "the room is still reached");
  assert.equal(executeRouteSearch(snapshot, request({}, { accessBlockers: [EVERYWHERE] })).points, null);
  assert.equal(executeRouteSearch(snapshot, request({}, { dynamicCollisionGrid: makeBlockerGrid([EVERYWHERE]) })).points, null);
  assert.deepEqual(snapshot.seatLayout?.props, [bench], "the map of the worker stays as it is");
});

test("a chosen seat is found among many, and a taken one is said to be taken", () => {
  const props = Array.from({ length: 200 }, (_, index): RoomLayoutProp => ({ ...bench, id: `seat-${index}`, x: -100 + index, width: 1 }));
  const wide: RouteSearchSnapshot = { ...snapshot, world: { ...snapshot.world, width: 500, depth: 100 }, seatLayout: { props, zones: [] } };
  const seatId = roomPropSeatReference("seat-199", 0);
  assert.equal(executeRouteSearch(wide, request({ goal: { kind: "seat", seatId } })).propId, seatId);
  assert.deepEqual(executeRouteSearch(wide, request({ goal: { kind: "seat", seatId }, occupiedSeatIds: [seatId] })), { points: null, reason: "seat-taken" });
});

test("a way through a restroom or the room of somebody else is taken only when there is no other", () => {
  const strip = { x: 0, z: 0, width: 16, depth: 4 };
  const lengthM = (start: { x: number; z: number }, points: { x: number; z: number }[]) => points.reduce((sum, point, index) => sum + Math.hypot(point.x - (points[index - 1] ?? start).x, point.z - (points[index - 1] ?? start).z), 0);
  for (const kind of ["restroom", "private"] as const) {
    const around: RouteSearchSnapshot = { ...snapshot, seatLayout: { props: [], zones: [{ ...zone, ...strip, kind }] } };
    const start = { x: 0, z: -8 }, journey = { goal: { kind: "place", at: { x: 0, z: 8 } } } as const;
    const way = executeRouteSearch(around, request(journey, { start }));
    assert.ok(lengthM(start, way.points!) > 20, `${kind}: walks around`);
    const closed: RouteSearchSnapshot = { ...around, seatLayout: { props: [], zones: [{ ...zone, ...strip, width: 20, kind }] } };
    assert.ok(executeRouteSearch(closed, request(journey, { start })).points, `${kind}: walks through when nothing else leads there`);
  }
});
