import assert from "node:assert/strict";
import test from "node:test";
import type { Pool } from "pg";
import { ROOM_PROP_CATALOG, type RoomLayoutProp } from "@gammyverse/shared";
import { applyOfficePropOps, saveOfficeProps } from "./repository.js";

const floor = ROOM_PROP_CATALOG.find((item) => item.asset === "office-townhall-stage")!;
const make = (id: string, x: number, z = 0) => ({ id, asset: floor.asset, x, z, rotation: 0, collision: floor.collision === true, width: floor.width, depth: floor.depth }) as unknown as RoomLayoutProp;

class Seam {
  props: unknown[]; version = 4; queries: string[] = [];
  constructor(initial: RoomLayoutProp[]) { this.props = initial; }
  async query(sql: string, values: unknown[] = []) {
    this.queries.push(sql.split(/\s+/)[0]!);
    if (sql.startsWith("SELECT config ")) return { rows: [{ config: { version: 1, layout: { dimensions: { width: 100, depth: 100 }, props: [] } } }] };
    if (sql.startsWith("SELECT username")) return { rows: (values[0] as string[]).map((username) => ({ username, name: `${username[0]!.toUpperCase()}${username.slice(1)}` })) };
    if (sql.startsWith("SELECT props")) return { rows: [{ props: this.props, config_version: this.version }] };
    if (sql.startsWith("UPDATE app_office_props")) { this.props = JSON.parse(String(values[1])); this.version += 1; return { rows: [{ config_version: this.version }] }; }
    return { rows: [] };
  }
  dependencies() {
    const store = { query: this.query.bind(this), connect: async () => ({ query: this.query.bind(this), release() {} }) } as unknown as Pool;
    return { store, role: async () => "user" };
  }
}
const ids = (seam: Seam) => (seam.props as RoomLayoutProp[]).map((prop) => prop.id);

test("two members saving from the same old copy both succeed and the version moves once each", async () => {
  const seam = new Seam([make("a", 0), make("b", 3), make("c", 6)]);
  const a = await applyOfficePropOps("alice", "o", { ops: [{ op: "upsert", prop: make("a", 10), base: make("a", 0) }, { op: "remove", id: "c", base: make("c", 6) }] }, false, seam.dependencies());
  const b = await applyOfficePropOps("bob", "o", { ops: [{ op: "upsert", prop: make("b", 12), base: make("b", 3) }, { op: "upsert", prop: make("d", 20) }] }, false, seam.dependencies());
  assert.deepEqual([a.applied, a.conflicts.length, a.configVersion, b.applied, b.conflicts.length, b.configVersion], [2, 0, 5, 2, 0, 6]);
  assert.deepEqual(ids(seam), ["a", "b", "d"]);
  assert.deepEqual((seam.props as RoomLayoutProp[]).map((prop) => prop.x), [10, 12, 20]);
});

test("a conflicting edit is reported, the rest still saves, and an all-conflict request changes nothing", async () => {
  const seam = new Seam([make("a", 9), make("b", 3)]);
  const mixed = await applyOfficePropOps("bob", "o", { ops: [{ op: "upsert", prop: make("a", 1), base: make("a", 0) }, { op: "upsert", prop: make("b", 4), base: make("b", 3) }] }, false, seam.dependencies());
  assert.deepEqual([mixed.applied, mixed.conflicts.map((item) => item.id), mixed.configVersion], [1, ["a"], 5]);
  const version = seam.version;
  const none = await applyOfficePropOps("bob", "o", { ops: [{ op: "upsert", prop: make("a", 1), base: make("a", 0) }] }, false, seam.dependencies());
  assert.deepEqual([none.applied, none.configVersion, seam.version], [0, version, version], "no version bump when nothing applied");
});

test("a conflict names the person who changed that very thing, and nobody when it is not known", async () => {
  const seam = new Seam([make("a", 0), make("b", 3), make("c", 6)]), save = (who: string, ...ops: unknown[]) => applyOfficePropOps(who, "named", { ops }, false, seam.dependencies());
  await save("ann", { op: "upsert", prop: make("a", 10), base: make("a", 0) });
  await save("ben", { op: "remove", id: "b", base: make("b", 3) });
  seam.props = (seam.props as RoomLayoutProp[]).map((prop) => prop.id === "c" ? make("c", 9) : prop);
  const late = await save("cat", { op: "upsert", prop: make("a", 1), base: make("a", 0) }, { op: "upsert", prop: make("b", 4), base: make("b", 3) }, { op: "upsert", prop: make("c", 7), base: make("c", 6) });
  assert.deepEqual(late.conflicts.map((conflict) => [conflict.id, conflict.changedBy]), [["a", "Ann"], ["b", "Ben"], ["c", null]]);
  await saveOfficeProps("dan", "named", { configVersion: seam.version, props: [make("a", 20)] }, false, { ...seam.dependencies(), role: async () => "owner" } as never);
  const after = await save("cat", { op: "upsert", prop: make("a", 1), base: make("a", 0) });
  assert.deepEqual(after.conflicts.map((conflict) => conflict.changedBy), [null], "Dan replaced the whole room, so it is not Ann any more");
});

test("the merged props still go through the full validation and a bad change saves nothing", async () => {
  const seam = new Seam([make("a", 0)]);
  const before = JSON.stringify(seam.props);
  await assert.rejects(applyOfficePropOps("bob", "o", { ops: [{ op: "upsert", prop: make("far", 5000) }] }, false, seam.dependencies()), /outside/);
  await assert.rejects(applyOfficePropOps("bob", "o", { ops: [{ op: "upsert", prop: { id: "x", asset: "no-such-asset", x: 0, z: 0, rotation: 0 } }] }, false, seam.dependencies()), /unsupported|malformed/);
  assert.equal(JSON.stringify(seam.props), before);
  assert.equal(seam.version, 4);
  assert.ok(seam.queries.includes("ROLLBACK"));
});

test("a stranger cannot apply changes", async () => {
  const seam = new Seam([make("a", 0)]);
  const dependencies = { ...seam.dependencies(), role: async () => null };
  await assert.rejects(applyOfficePropOps("eve", "o", { ops: [{ op: "remove", id: "a" }] }, false, dependencies as never), /access denied/);
});

// A pool of one connection: asking for a second connection while holding the first would
// hang forever, which is how the load test starved the real pool.
class SingleConnectionSeam extends Seam {
  held = false; commits = 0; maxQueued = 0; starved = false;
  override async query(sql: string, values: unknown[] = []) {
    if (sql.startsWith("COMMIT")) this.commits += 1;
    return super.query(sql, values);
  }
  override dependencies() {
    const direct = this.query.bind(this);
    const store = {
      query: async (sql: string, values?: unknown[]) => { if (this.held) { this.starved = true; throw new Error("pool starved"); } return direct(sql, values); },
      connect: async () => {
        if (this.held) { this.starved = true; throw new Error("pool starved"); }
        this.held = true;
        return { query: direct, release: () => { this.held = false; } };
      },
    } as unknown as Pool;
    return { store, role: async () => "user" };
  }
}

test("a crowd of simultaneous saves is committed in a few batches without starving the connection pool", async () => {
  const seam = new SingleConnectionSeam([make("shared", 0)]);
  const dependencies = seam.dependencies();
  const editors = Array.from({ length: 40 }, (_, index) => applyOfficePropOps(`u${index}`, "crowd", { ops: [
    { op: "upsert", prop: make(`own-${index}`, index) },
    ...(index % 4 === 0 ? [{ op: "upsert", prop: make("shared", 10 + index * 0.1), base: make("shared", 0) }] : []),
  ] }, false, dependencies as never));
  const results = await Promise.all(editors);
  assert.equal(seam.starved, false, "no request asked for a second connection while holding one");
  assert.ok(seam.commits <= 3, `expected a few group commits, got ${seam.commits}`);
  assert.equal((seam.props as RoomLayoutProp[]).length, 41);
  assert.equal(results.every((result) => result.applied >= 1), true);
  const conflicted = results.filter((result) => result.conflicts.length > 0).length;
  assert.equal(conflicted, 9, "ten editors tried to move the shared prop from the same copy; exactly one wins");
  assert.equal((seam.props as RoomLayoutProp[]).find((prop) => prop.id === "shared")!.x >= 10, true);
});

test("one invalid request in a batch fails alone and everyone else still saves", async () => {
  const seam = new SingleConnectionSeam([make("a", 0)]);
  const dependencies = seam.dependencies();
  const outcomes = await Promise.allSettled([
    applyOfficePropOps("u1", "mixed", { ops: [{ op: "upsert", prop: make("good-1", 1) }] }, false, dependencies as never),
    applyOfficePropOps("u2", "mixed", { ops: [{ op: "upsert", prop: make("far-away", 9999) }] }, false, dependencies as never),
    applyOfficePropOps("u3", "mixed", { ops: [{ op: "upsert", prop: make("good-3", 3) }] }, false, dependencies as never),
  ]);
  assert.deepEqual(outcomes.map((outcome) => outcome.status), ["fulfilled", "rejected", "fulfilled"]);
  assert.deepEqual(ids(seam).sort(), ["a", "good-1", "good-3"]);
});

test("nobody can put furniture on a person, in a change and in a full save; the one who furnishes steps aside instead", async () => {
  const crate = { id: "crate", asset: "vx-crate-big-oak", x: 5, z: 5, rotation: 0 };
  const saves = {
    change: (seam: Seam, username: string, dependencies: object) => applyOfficePropOps(username, "o", { ops: [{ op: "upsert", prop: crate }] }, false, { ...seam.dependencies(), ...dependencies } as never),
    full: (seam: Seam, username: string, dependencies: object) => saveOfficeProps(username, "o", { configVersion: 4, props: [crate] }, false, { ...seam.dependencies(), ...dependencies } as never),
  };
  for (const [name, save] of Object.entries(saves)) {
    const asked: string[] = [], people = async (officeId: string) => { asked.push(officeId); return [{ username: "ada", x: 5.3, z: 5 }]; };
    const seam = new Seam([]);
    await assert.rejects(save(seam, "bob", { people }), /Somebody is standing where you put/, name);
    assert.deepEqual([seam.version, seam.props, asked], [4, [], ["o"]], name);
    await save(seam, "ada", { people });
    assert.deepEqual([seam.version, ids(seam)], [5, ["crate"]], name);
    asked.length = 0;
    await assert.rejects(save(new Seam([]), "eve", { people, role: async () => null }), /access denied/, name);
    assert.deepEqual(asked, [], `${name}: a stranger learns nothing about where people stand`);
  }
});

test("furniture of several people that is saved together is still checked for each of them", async () => {
  const seam = new Seam([]), dependencies = { ...seam.dependencies(), people: async () => [{ username: "ada", x: 5.3, z: 5 }] };
  const put = (username: string, id: string, x: number) => applyOfficePropOps(username, "together", { ops: [{ op: "upsert", prop: { id, asset: "vx-crate-big-oak", x, z: 5, rotation: 0 } }] }, false, dependencies);
  const results = await Promise.allSettled([put("cy", "far", 20), put("cy", "farther", 25), put("ada", "hers", 5.7), put("bob", "his", 4.7)]);
  assert.deepEqual(results.map(result => result.status), ["fulfilled", "fulfilled", "fulfilled", "rejected"]);
  assert.deepEqual(ids(seam).sort(), ["far", "farther", "hers"]);
});

test("a furniture save uses the map that is active when the transaction starts and holds it through the write", async () => {
  class Switched extends Seam {
    small = false;
    locked = false;
    override async query(sql: string, values: unknown[] = []) {
      if (sql === "BEGIN") this.small = true;
      if (sql.startsWith("SELECT config ") && this.small) {
        this.locked = sql.endsWith("FOR SHARE");
        return { rows: [{ config: { version: 1, layout: { dimensions: { width: 40, depth: 40 }, props: [] } } }] };
      }
      return super.query(sql, values);
    }
  }
  const desk = make("before-the-move", 36);
  for (const full of [false, true]) {
    const seam = new Switched([]);
    const deps = { ...seam.dependencies(), role: async () => "owner" };
    await assert.rejects(full
      ? saveOfficeProps("ann", "moving", { configVersion: 4, props: [desk] }, false, deps)
      : applyOfficePropOps("ann", "moving", { ops: [{ op: "upsert", prop: desk }] }, false, deps), /outside/);
    assert.equal(seam.locked, true);
    assert.deepEqual(ids(seam), []);
    assert.equal(seam.version, 4);
  }
});
