import assert from "node:assert/strict";
import test from "node:test";
import type { RoomLayout, RoomLayoutProp } from "@gammyverse/shared";
import { listNames } from "./editorWords.js";
import { changeNames, changedPieces, joinMaps, sameContent } from "./mapMerge.js";

const thing = (id: string, x = 0): RoomLayoutProp => ({ id, asset: "office-townhall-stage", x, z: 0, rotation: 0, collision: false, width: 6, depth: 3 });
const room = (id: string, name: string, x: number, z = 0) => ({
  zone: { id, name, kind: "meeting" as const, x, z, width: 6, depth: 6, color: "#8ecae6" },
  wall: { id: `${id}-south`, axis: "horizontal" as const, x, z: z + 3, length: 6, thickness: 0.18, height: 2.4 },
  door: { id: `${id}-entrance-1`, wallId: `${id}-south`, offset: 0, width: 1.2 },
});
const map = (rooms: ReturnType<typeof room>[], props: RoomLayoutProp[] = [], rest: Partial<RoomLayout> = {}): RoomLayout => ({ version: 1, props, zones: rooms.map((r) => r.zone), walls: rooms.map((r) => r.wall), doors: rooms.map((r) => r.door), dimensions: { width: 100, depth: 100 }, ...rest });
const names = (layout: RoomLayout) => layout.zones.map((zone) => zone.name);

const base = map([room("a", "Garden", -20), room("b", "Library", 0)], [thing("p1"), thing("p2", 10)]);

test("work on different places joins completely: a new room, a renamed room, moved and removed things", () => {
  const mine = { ...map([room("a", "Garden", -20), room("b", "Library", 0), room("c", "Quiet room", 20)], [thing("p1", 5)]), spawnPoint: { x: 1, z: 1 } };
  const newest = map([room("a", "Big garden", -20), room("b", "Library", 0)], [thing("p1"), thing("p2", 10), thing("p3", 30)]);
  const { layout, newestKept } = joinMaps(base, mine, newest);
  assert.deepEqual(newestKept, []);
  assert.deepEqual(names(layout), ["Big garden", "Library", "Quiet room"]);
  assert.deepEqual(layout.props.map((prop) => [prop.id, prop.x]), [["p1", 5], ["p3", 30]]);
  assert.deepEqual([layout.walls.length, layout.doors.length, layout.spawnPoint, layout.dimensions], [3, 3, { x: 1, z: 1 }, { width: 100, depth: 100 }]);
});

test("where both changed the same room the newest stays, whole, and it is named", () => {
  const mine = map([room("a", "My garden", -20), room("b", "Library", 0)], [thing("p1", 7), thing("p2", 10)]);
  const newest = map([room("a", "Ann's garden", -22), room("b", "Library", 0)], base.props);
  const { layout, newestKept } = joinMaps(base, mine, newest);
  assert.deepEqual(newestKept, ["My garden"]);
  assert.equal(names(layout)[0], "Ann's garden");
  assert.deepEqual([layout.walls[0]!.x, layout.doors.length, layout.props[0]!.x], [-22, 2, 7], "the walls belong to the same version as the room, and the rest of my work is in");
});

test("a room of mine does not land in a new room of somebody else, and a deleted room is not brought back quietly", () => {
  const mine = map([room("a", "Garden", -20), room("b", "Library", 0), room("c", "Quiet room", 20)], base.props);
  const newest = map([room("a", "Garden", -20), room("b", "Library", 0), room("d", "Workshop", 23)], base.props);
  const crowded = joinMaps(base, mine, newest);
  assert.deepEqual([names(crowded.layout), crowded.newestKept], [["Garden", "Library", "Workshop"], ["Quiet room"]]);
  const renamed = map([room("a", "Garden", -20), room("b", "Reading room", 0)], base.props);
  const removed = joinMaps(base, renamed, map([room("a", "Garden", -20)], base.props));
  assert.deepEqual([names(removed.layout), removed.newestKept], [["Garden"], ["Reading room"]]);
  assert.deepEqual(names(joinMaps(base, map([room("a", "Garden", -20)], base.props), base).layout), ["Garden"], "a room that I deleted and nobody touched is gone");
});

test("desk owners are never a change of mine, and the joined map has those of the newest", () => {
  const desk = (owner?: string) => ({ ...base, zones: base.zones.map((zone, index) => (index === 1 ? { ...zone, kind: "private" as const, ...(owner ? { ownerUsername: owner } : {}) } : zone)) });
  assert.deepEqual(changedPieces(desk(), desk("ann")), []);
  const { layout, newestKept } = joinMaps(desk(), { ...desk(), props: [thing("p1", 3), thing("p2", 10)] }, desk("ann"));
  assert.deepEqual([layout.zones[1]!.ownerUsername, newestKept, layout.props[0]!.x], ["ann", [], 3]);
});

test("the unsaved work is named in words a person knows", () => {
  const mine = map([room("a", "Garden", -20), room("c", "Quiet room", 20)], [thing("p1", 4), thing("p2", 11), thing("n", 3)]);
  assert.deepEqual(changedPieces(base, mine).map(({ kind, name }) => `${kind} ${name}`), ["added Quiet room", "changed Town Hall · Stage", "changed Town Hall · Stage", "added Town Hall · Stage", "removed Library"]);
  assert.equal(listNames(changeNames(base, mine)), "Quiet room, Town Hall · Stage (3 times) and Library");
  assert.equal(listNames(["a", "b", "c", "d", "e"]), "a, b, c and 2 more");
  assert.equal(listNames(["a", "b", "c", "d"]), "a, b, c and d");
});

test("a field that is missing and a field that is undefined are the same", () => {
  assert.ok(sameContent({ id: "p", elevation: undefined }, { id: "p" }) && sameContent({ id: "p" }, { elevation: undefined, id: "p" }));
  assert.ok(!sameContent({ id: "p", elevation: 1 }, { id: "p" }) && !sameContent({ id: "p" }, { id: "p", elevation: 1 }) && !sameContent([1, 2], [1]));
});
