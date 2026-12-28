import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { writeRoutesCorpus } from "../../tools/routesCorpus.js";
import { campusWorldFromConfig, isPositionWalkable, type Position, type RoomLayout, type RoomLayoutFloor } from "@gammyverse/shared";
import { searchJourney, type JourneySearch } from "./journeySearch.js";
import { walkAlong } from "./routeProgress.js";
import type { RouteSearchSnapshot } from "./routeSearchProtocol.js";

const distance = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.z - b.z);
const wall = (id: string, axis: "horizontal" | "vertical", x: number, z: number, length: number) => ({ id, axis, x, z, length, thickness: 0.2, height: 2.4 });
function garden(part: Partial<RoomLayout>) {
  const layout: RoomLayout = { version: 1, dimensions: { width: 60, depth: 60 }, ground: { look: "grass" }, props: [], zones: [], walls: [], doors: [], ...part };
  const world = campusWorldFromConfig({ version: 1, layout }), snapshot: RouteSearchSnapshot = { roomId: "garden", revision: 1, world, seatLayout: { props: layout.props, zones: layout.zones } };
  return { world, search: (start: Position, goal: JourneySearch["goal"], taken: Position[] = []) => searchJourney(snapshot, world, start, { goal, taken, occupiedSeatIds: [] }) };
}
const PERSON = { x: 0, z: 0 };

test("nearest restroom search skips a nearer enclosed room and finds reachable free floor", () => {
  const near = { id: "near", kind: "restroom" as const, name: "Near", x: 5, z: 0, width: 4, depth: 4, color: "#ffffff" };
  const far = { ...near, id: "far", name: "Far", x: -12 };
  const closed = [wall("n", "horizontal", 5, -2, 4), wall("s", "horizontal", 5, 2, 4), wall("w", "vertical", 3, 0, 4), wall("e", "vertical", 7, 0, 4)];
  const f = garden({ zones: [near, far], walls: closed });
  const found = f.search(PERSON, { kind: "restroom", zoneIds: [near.id, far.id] });
  assert.ok(found.points, JSON.stringify(found));
  assert.ok(Math.abs(found.destination.x - far.x) < far.width / 2 && Math.abs(found.destination.z) < far.depth / 2);
  const denied = f.search(PERSON, { kind: "restroom", zoneIds: [near.id] });
  assert.equal(denied.points, null);
  assert.equal(f.search(PERSON, { kind: "restroom", zoneIds: [] }).points, null);
});

test("a visitor outdoors ends on the side of the person, not behind a wall, water or a cliff", () => {
  const between: Array<[string, Partial<RoomLayout>]> = [
    ["wall", { walls: [wall("wall", "vertical", 0.8, 0, 20)] }],
    ["water", { floors: [{ id: "pond", x: 0.8, z: 0, width: 0.4, depth: 20, look: "water" }] }],
    ["cliff", { floors: [{ id: "hill", x: 5.75, z: 0, width: 10, depth: 20, look: "grass", rise: 1 }, { id: "stairs", x: 11.75, z: 0, width: 2, depth: 4, look: "slabs", rise: 1, steps: "west" }] }],
  ];
  for (const [what, part] of between) {
    const start = what === "cliff" ? { x: 3, z: 0 } : { x: 8, z: 0 }, found = garden(part).search(start, { kind: "beside", at: PERSON }, [PERSON]);
    assert.ok(found.points, `${what}: ${JSON.stringify(found)}`);
    assert.ok(found.destination.x < 0.6, `${what}: ends at ${found.destination.x}, on the wrong side`);
    assert.ok(distance(found.destination, PERSON) <= 5);
  }
});

test("two people talk from 1.2 m on, also when a nearer place lies on the way; nearer only when nothing else is free", () => {
  // A lane 1.4 m wide with the person in it. Others wait in a row on this side and leave only a place 1 m from the person.
  const row = [-2, -2.9, -3.8, -4.7].map(x => ({ x, z: 0 })), start = { x: -5.9, z: 0 };
  const walls = [wall("north", "horizontal", 0, -0.8, 40), wall("south", "horizontal", 0, 0.8, 40)];
  const found = garden({ walls }).search(start, { kind: "beside", at: PERSON }, [PERSON, ...row]);
  assert.ok(found.points && distance(found.destination, PERSON) >= 1.2, JSON.stringify(found));
  const closed = garden({ walls: [...walls, wall("end", "vertical", 0.6, 0, 1.6)] }).search(start, { kind: "beside", at: PERSON }, [PERSON, ...row, { x: -5.6, z: 0 }]);
  assert.ok(closed.points && distance(closed.destination, PERSON) >= 0.9 && distance(closed.destination, PERSON) < 1.2, JSON.stringify(closed));
});

test("walks over bridges and steps never touch the edge of water or of a cliff", () => {
  const floors: RoomLayoutFloor[] = [
    { id: "river", x: 0, z: 0, width: 5, depth: 60, look: "water" }, { id: "bridge-1", x: 0, z: -12, width: 7, depth: 1.5, look: "deck" }, { id: "bridge-2", x: 0, z: 14.1, width: 7, depth: 1.03, look: "deck" },
    { id: "pond", x: -14, z: 6, width: 7.3, depth: 5.1, look: "water", shape: "round" },
    { id: "hill", x: 14, z: 0, width: 12, depth: 16, look: "grass", rise: 1 }, { id: "stairs", x: 7, z: 2, width: 2, depth: 2, look: "slabs", rise: 1, steps: "east" },
  ];
  const { world, search } = garden({ floors }), fast = { ...world, movementSpeed: 15 };
  let state = 5, walked = 0, across = 0;
  const next = () => { state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0; return state / 2 ** 32 * 50 - 25; };
  const place = () => { for (;;) { const at = { x: next(), z: next() }; if (isPositionWalkable(at, world)) return at; } };
  for (let pair = 0; pair < 150; pair += 1) {
    const start = place(), end = place(), found = search(start, { kind: "place", at: end }), where = `${JSON.stringify(start)} to ${JSON.stringify(end)}`;
    assert.ok(found.points, `${where}: ${JSON.stringify(found)}`);
    const route = { points: found.points, index: 0 };
    let at = start;
    for (let tick = 0; tick < 1200; tick += 1) {
      const step = walkAlong(route, at, 0.05, fast);
      assert.ok(!step.heldUp, `${where}: held up at ${JSON.stringify(step.position)}`);
      at = step.position;
      if (step.arrived) break;
    }
    assert.ok(distance(at, end) < 0.05, where);
    walked += 1; if (start.x * end.x < 0) across += 1;
  }
  assert.ok(across > 40, `${across} of ${walked} over a bridge`);
});

test("the Rust route corpus retains the reference grids, destinations and ordered waypoints", () => {
  const file = new URL("../../../../rust/office-rules/tests/corpus/routes.txt", import.meta.url);
  assert.equal(readFileSync(file, "utf8"), writeRoutesCorpus(), "Regenerate with pnpm --filter @gammyverse/shared rules:corpus");
});
