import assert from "node:assert/strict";
import test from "node:test";
import { keepStoredGround, readRoomLayout, withExplicitGround, type RoomLayout } from "./index.js";

const WALL = { id: "wall", axis: "horizontal" as const, x: 0, z: 0, length: 4, thickness: 0.2, height: 2.4 };
const STORED: RoomLayout = {
  version: 1, props: [], zones: [], doors: [], ground: { look: "grass" }, floors: [{ id: "hill", x: 0, z: 0, width: 8, depth: 6, look: "grass", rise: 1 }],
  walls: [{ ...WALL, finish: "stripes", back: { finish: "brick" } }, { ...WALL, id: "gone" }],
};
/** What a page from before the painted maps sends back. */
const OLD_PAGE = { props: [], zones: [], walls: [WALL, { ...WALL, id: "new" }], doors: [] };

test("a save from an older page keeps the ground, the floors and the finishes it does not know", () => {
  const kept = readRoomLayout({ layout: keepStoredGround(OLD_PAGE, STORED) });
  assert.deepEqual([kept.ground, kept.floors], [STORED.ground, STORED.floors]);
  assert.deepEqual(kept.walls, [STORED.walls[0], { ...WALL, id: "new" }], "walls that it removed or added stay so");
  assert.equal(readRoomLayout({ layout: keepStoredGround({ ...OLD_PAGE, walls: [{ ...WALL, finish: "panel" }] }, STORED) }).walls[0]!.finish, "panel", "what it does say counts");
});

test("a page that names its ground decides everything itself, also that nothing is left", () => {
  const { ground: _ground, floors: _floors, ...bare } = STORED, removed = keepStoredGround(withExplicitGround({ ...bare, walls: [WALL] }), STORED);
  assert.deepEqual(readRoomLayout({ layout: removed }), { ...bare, walls: [WALL] });
  assert.deepEqual(keepStoredGround(OLD_PAGE, { ...bare, walls: [] }), OLD_PAGE, "nothing stored, nothing added");
  assert.deepEqual(keepStoredGround({ ...OLD_PAGE, ground: { look: "sand" } }, STORED).floors, STORED.floors, "floors that nobody mentions stay");
});
