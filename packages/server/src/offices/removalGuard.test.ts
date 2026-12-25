import assert from "node:assert/strict";
import test from "node:test";
import type { Pool } from "pg";
import { ROOM_PROP_CATALOG, type RoomLayoutProp } from "@gammyverse/shared";
import { countPropsCutOff, isPropInside } from "./propBoundary.js";
import { createRemovalGuard, MEMBER_REMOVAL_LIMIT, MEMBER_REMOVAL_WINDOW_MS, OWN_ITEM_MS } from "./removalGuard.js";
import { applyOfficePropOps, saveOfficeMapLayout, saveOfficeProps } from "./repository.js";

const floor = ROOM_PROP_CATALOG.find((item) => item.asset === "office-townhall-stage")!;
const make = (id: string, x = 0, z = 0) => ({ id, asset: floor.asset, x, z, rotation: 0, collision: floor.collision === true, width: floor.width, depth: floor.depth }) as unknown as RoomLayoutProp;
const many = (count: number) => Array.from({ length: count }, (_, i) => make(`p${i}`));

/** Just enough of PostgreSQL to follow what a save writes. */
function office(props: RoomLayoutProp[], role: string, size = { width: 100, depth: 100 }) {
  const state = { props: props as unknown[], version: 1, map: { version: 1, layout: { dimensions: size, props: [], zones: [], walls: [], doors: [] } } as unknown, writes: [] as string[] };
  const removals = createRemovalGuard();
  const query = async (sql: string, values: unknown[] = []) => {
    if (/^(INSERT INTO app_office_revisions|UPDATE app_office)/.test(sql)) state.writes.push(sql.match(/app_office\w*/)![0]);
    if (sql.includes("SELECT 1 FROM app_offices")) return { rows: [{}], rowCount: 1 };
    if (sql.startsWith("SELECT config")) return { rows: [{ config: state.map, config_version: 1 }] };
    if (sql.startsWith("SELECT props")) return { rows: [{ props: state.props, config_version: state.version }] };
    if (sql.startsWith("UPDATE app_office_props")) { state.props = JSON.parse(String(values[1])); state.version += 1; return { rows: [{ props: state.props, config_version: state.version }] }; }
    if (sql.startsWith("UPDATE app_office_map_layouts")) { state.map = JSON.parse(String(values[1])); return { rows: [{ config: state.map, config_version: 2 }] }; }
    return { rows: [] };
  };
  const store = { query, connect: async () => ({ query, release() {} }) } as unknown as Pool;
  return { state, dependencies: { store, role: async () => role, removals } };
}
const removeAll = (props: RoomLayoutProp[]) => ({ ops: props.map((prop) => ({ op: "remove", id: prop.id })) });

test("a member who saves an empty office is refused and nothing is written; an owner's save keeps the old state first", async () => {
  const props = many(MEMBER_REMOVAL_LIMIT + 1);
  const member = office(props, "user");
  await assert.rejects(saveOfficeProps("mia", "wipe", { configVersion: 1, props: [] }, false, member.dependencies), /Members can remove up to 50 items in 10 minutes/);
  await assert.rejects(applyOfficePropOps("mia", "wipe", removeAll(props), false, member.dependencies), /Members can remove up to 50 items/);
  assert.deepEqual([member.state.props.length, member.state.writes], [props.length, []]);
  for (const role of ["owner", "admin", "maintainer"]) {
    const manager = office(props, role);
    await saveOfficeProps("boss", "wipe", { configVersion: 1, props: [] }, false, manager.dependencies);
    assert.deepEqual([manager.state.props.length, manager.state.writes.slice(0, 2)], [0, ["app_office_revisions", "app_office_props"]], "the copy is made before the change");
  }
});

test("many small removals count together, also inside one batch, and a failed save gives its count back", async () => {
  const props = many(200), member = office(props, "user");
  const step = (from: number, count: number) => applyOfficePropOps("mia", "steps", removeAll(props.slice(from, from + count)), false, member.dependencies);
  const answers = await Promise.allSettled([step(0, 1), ...Array.from({ length: 6 }, (_, i) => step(10 + i * 20, 20))]);
  assert.equal(answers.filter((answer) => answer.status === "fulfilled").length, 3);
  assert.equal(member.state.props.length, 200 - 41);
  const failing = { ops: [...removeAll(props.slice(150, 159)).ops, { op: "upsert", prop: make("far", 5000) }] };
  for (let i = 0; i < 5; i++) await assert.rejects(applyOfficePropOps("mia", "steps", failing, false, member.dependencies), /outside/);
  assert.equal((await step(150, 9)).applied, 9);
  await assert.rejects(step(170, 1), /Members can remove/);
});

test("the count ends after its window and belongs to one person in one office", () => {
  let time = 0;
  const guard = createRemovalGuard(() => time), full = many(MEMBER_REMOVAL_LIMIT), one = [make("one")];
  guard.take("a", "mia", "user", full, []);
  assert.throws(() => guard.take("a", "mia", "user", one, []));
  guard.take("b", "mia", "user", one, []);
  guard.take("a", "tom", "user", one, []);
  guard.take("a", "mia", "admin", many(1_000), []);
  time = MEMBER_REMOVAL_WINDOW_MS;
  guard.take("a", "mia", "user", full, []);
});

test("a member can take away what they just placed, but not make old items their own", () => {
  let time = 0;
  const guard = createRemovalGuard(() => time), old = [make("old")], placed = [...old, ...many(300)];
  guard.take("a", "mia", "user", old, placed);
  guard.take("a", "mia", "user", placed, old);
  guard.take("a", "mia", "user", old, placed);
  assert.throws(() => guard.take("a", "tom", "user", placed, old), /Members can remove/, "placed by somebody else");
  // Moving an item, or saving it again, does not place it.
  guard.take("a", "tom", "user", placed, placed.map((prop) => ({ ...prop, x: 9 })));
  assert.throws(() => guard.take("a", "tom", "user", placed, old), /Members can remove/);
  const failed = guard.take("a", "mia", "user", placed, old);
  failed();
  guard.take("a", "mia", "user", placed, old);
  guard.take("a", "mia", "user", old, placed)();
  assert.throws(() => guard.take("a", "mia", "user", placed, old), /Members can remove/, "a failed save places nothing");
  guard.take("a", "mia", "user", old, placed);
  time = OWN_ITEM_MS;
  assert.throws(() => guard.take("a", "mia", "user", placed, old), /Members can remove/, "after an hour it belongs to the office");
});

test("a map that would leave furniture outside is refused with the number of items; what is outside already blocks nothing", async () => {
  const props = [make("middle"), make("east", 40), make("west", -40)];
  const wide = office(props, "owner");
  const layout = (width: number) => ({ configVersion: 1, layout: { dimensions: { width, depth: 100 }, props: [], zones: [], walls: [], doors: [] } });
  await assert.rejects(saveOfficeMapLayout("boss", false, "size", layout(60), wide.dependencies), /2 items stand outside the 60 × 100 m office boundary\. Move or remove them first\./);
  assert.deepEqual(wide.state.writes.filter((table) => table === "app_office_map_layouts"), []);
  const cut = office(props, "user", { width: 60, depth: 100 });
  await saveOfficeMapLayout("boss", false, "size", layout(60), { ...cut.dependencies, role: async () => "owner" });
  assert.equal((await applyOfficePropOps("mia", "size", { ops: [{ op: "remove", id: "middle" }] }, false, cut.dependencies)).applied, 1);
  assert.equal((await applyOfficePropOps("mia", "size", { ops: [{ op: "remove", id: "east" }] }, false, cut.dependencies)).applied, 1);
  await assert.rejects(applyOfficePropOps("mia", "size", { ops: [{ op: "upsert", prop: make("west", -45), base: make("west", -40) }] }, false, cut.dependencies), /outside the 60 × 100 m/);
  await applyOfficePropOps("mia", "size", { ops: [{ op: "upsert", prop: make("west", 0, 20), base: make("west", -40) }] }, false, cut.dependencies);
});

test("the border counts the turned footprint", () => {
  const long = { x: 0, z: 0, width: 10, depth: 2, rotation: 0 }, size = { width: 100, depth: 10 };
  assert.equal(isPropInside({ ...long, z: 4 }, size), true);
  assert.equal(isPropInside({ ...long, z: 4, rotation: Math.PI / 2 }, size), false);
  assert.equal(countPropsCutOff([make("a", 40), make("b", 400)], { width: 100, depth: 100 }, { width: 50, depth: 100 }), 1);
});
