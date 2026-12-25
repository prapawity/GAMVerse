import assert from "node:assert/strict";
import test from "node:test";
import { ROOM_PROP_CATALOG, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";
import { classifyMapChange, worldGeometrySignature } from "./mapChangeImpact.js";
import { coalescedByKey } from "./coalescedRefresh.js";

const definition = (predicate: (item: (typeof ROOM_PROP_CATALOG)[number]) => boolean) => ROOM_PROP_CATALOG.find(predicate)!;
const DECORATION = definition(item => item.collision === false && !item.interaction && !item.vehicleId && !item.wallMounted);
const BLOCKER = definition(item => item.collision === true && !item.interaction && !item.vehicleId);
const SEAT = definition(item => item.interaction === "sit");
const prop = (id: string, entry: { asset: string; width: number; depth: number; collision?: boolean }, x = 0, z = 0): RoomLayoutProp =>
  ({ id, asset: entry.asset, x, z, width: entry.width, depth: entry.depth, rotation: 0, collision: entry.collision === true });
const layout = (props: RoomLayoutProp[], extra: Partial<RoomLayout> = {}): RoomLayout => ({ version: 1, props, zones: [], walls: [], doors: [], ...extra });

test("moving or adding a non-colliding decoration changes the world but not navigation or seats", () => {
  const before = layout([prop("a", DECORATION)]);
  const moved = classifyMapChange(before, layout([prop("a", DECORATION, 3, 3)]));
  assert.deepEqual(moved, { worldGeometryChanged: true, navigationChanged: false, seatsChanged: false, changedPropIds: ["a"] });
  const added = classifyMapChange(before, layout([prop("a", DECORATION), prop("b", DECORATION, 1, 1)]));
  assert.equal(added.navigationChanged, false);
  assert.deepEqual(added.changedPropIds, ["b"]);
});

test("colliding props, seats, walls and zones invalidate navigation", () => {
  const empty = layout([]);
  assert.equal(classifyMapChange(empty, layout([prop("wall", BLOCKER)])).navigationChanged, true);
  assert.equal(classifyMapChange(layout([prop("wall", BLOCKER)]), empty).navigationChanged, true, "removing a blocker also reopens routes");
  const seat = classifyMapChange(empty, layout([prop("vx-chair-compact-wood-oak", SEAT)]));
  assert.equal(seat.seatsChanged, true);
  assert.equal(seat.navigationChanged, true);
  const zone = { id: "z", kind: "meeting" as const, name: "Z", x: 0, z: 0, width: 2, depth: 2, color: "#fff" };
  assert.equal(classifyMapChange(empty, layout([], { zones: [zone] })).navigationChanged, true);
  const reassigned = classifyMapChange(layout([], { zones: [{ ...zone, kind: "private", ownerUsername: "alice" }] }), layout([], { zones: [{ ...zone, kind: "private", ownerUsername: "bob" }] }));
  assert.equal(reassigned.navigationChanged, true, "a desk changing owner cancels desk walks");
  assert.equal(reassigned.worldGeometryChanged, false, "but it is not a geometry change");
});

test("water changes where people can walk, the look of a floor does not", () => {
  const floor = (look: "water" | "grass" | "planks") => layout([], { floors: [{ id: "floor", x: 0, z: 0, width: 6, depth: 6, look }] });
  assert.equal(classifyMapChange(floor("grass"), floor("water")).navigationChanged, true);
  assert.equal(classifyMapChange(floor("grass"), floor("water")).worldGeometryChanged, true);
  assert.deepEqual(classifyMapChange(floor("grass"), floor("planks")), { worldGeometryChanged: false, navigationChanged: false, seatsChanged: false, changedPropIds: [] });
});

test("an identical layout is a no-op and agrees with the geometry signature", () => {
  const same = layout([prop("a", DECORATION), prop("b", BLOCKER, 2, 2)]);
  const copy = layout([prop("b", BLOCKER, 2, 2), prop("a", DECORATION)]);
  assert.deepEqual(classifyMapChange(same, copy), { worldGeometryChanged: false, navigationChanged: false, seatsChanged: false, changedPropIds: [] });
  assert.equal(worldGeometrySignature(same), worldGeometrySignature(copy), "prop order must not matter");
  const changed = layout([prop("a", DECORATION, 1, 0), prop("b", BLOCKER, 2, 2)]);
  assert.notEqual(worldGeometrySignature(same), worldGeometrySignature(changed));
  assert.equal(classifyMapChange(same, changed).worldGeometryChanged, true);
});

test("coalesced refresh: one run in flight, one trailing run for a burst, later callers see later data", async () => {
  const starts: string[] = [];
  const gates: Array<() => void> = [];
  const refresh = coalescedByKey<string>((key) => new Promise<void>((resolve) => { starts.push(key); gates.push(resolve); }));
  const first = refresh("office");
  const burst = [refresh("office"), refresh("office"), refresh("office")];
  const other = refresh("other-office");
  await Promise.resolve();
  assert.deepEqual(starts, ["office", "other-office"], "burst has not started a second run yet");
  gates[0]!(); await first;
  await Promise.resolve(); await Promise.resolve();
  assert.deepEqual(starts, ["office", "other-office", "office"], "exactly one trailing run serves the whole burst");
  gates[2]!(); await Promise.all(burst);
  gates[1]!(); await other;
  assert.equal(starts.length, 3);
  const again = refresh("office");
  await Promise.resolve();
  assert.equal(starts.length, 4, "idle key starts immediately");
  gates[3]!(); await again;
});

test("coalesced refresh: failures reach their own waiters and do not wedge the key", async () => {
  let calls = 0;
  const refresh = coalescedByKey<string>(async () => { calls += 1; if (calls === 1) throw new Error("db down"); });
  await assert.rejects(refresh("office"), /db down/);
  await refresh("office");
  assert.equal(calls, 2);
});

test("raising a piece of ground closes the way across it; a new colour does not", () => {
  const garden = (part: object) => layout([], { ground: { look: "grass" }, floors: [{ id: "hill", x: 0, z: 0, width: 8, depth: 6, look: "grass", ...part }] });
  assert.equal(classifyMapChange(garden({}), garden({ rise: 1 })).navigationChanged, true);
  assert.equal(classifyMapChange(garden({ rise: 1 }), garden({ rise: 1, color: "#77aa55" })).navigationChanged, false);
});

test("a moved decoration does not work out water and hills again", () => {
  let reads = 0;
  const floors = Array.from({ length: 300 }, (_, i) => new Proxy({ id: `floor-${i}`, x: i % 20, z: i % 15, width: 8, depth: 6, look: i % 7 ? "grass" as const : "water" as const, ...(i % 5 ? {} : { rise: 1 }) }, { get: (floor, key) => { reads += 1; return Reflect.get(floor, key); } }));
  const garden = (x: number) => layout([prop("lamp", DECORATION, x)], { ground: { look: "grass" }, floors });
  assert.deepEqual(classifyMapChange(garden(0), garden(3)).changedPropIds, ["lamp"]);
  const FIELDS = 10, LAYOUTS = 2;
  assert.ok(reads <= floors.length * FIELDS * LAYOUTS, `${reads} looks at ${floors.length} floors`);
});
