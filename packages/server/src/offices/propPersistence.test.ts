import assert from "node:assert/strict";
import test from "node:test";
import type { Pool } from "pg";
import { MAP_LIMITS, ROOM_PROP_CATALOG, readRoomLayout } from "@gammyverse/shared";
import {
  OfficePropsVersionConflict,
  saveOfficeMapLayout,
  saveOfficeProps,
} from "./repository.js";

const OFFICE_ID = "interaction-office";
const USERNAME = "alice";
const INITIAL_VERSION = 1;
const CURRENT_PROPS_VERSION = 3;
const INTERACTION = {
  kind: "note",
  title: "Welcome",
  text: "Team notes",
} as const;
const PROP = {
  id: "welcome-board",
  asset: "office-townhall-stage",
  x: 0,
  z: 0,
  rotation: 0,
  interaction: INTERACTION,
};

class PersistenceSeam {
  readonly calls: string[] = [];
  props: unknown[] = [PROP];
  propsVersion = INITIAL_VERSION;
  map: unknown = {
    version: INITIAL_VERSION,
    layout: { props: [], zones: [], walls: [], doors: [] },
  };
  released = false;

  async query(
    sql: string,
    values: unknown[] = [],
  ): Promise<{ rows: unknown[]; rowCount?: number }> {
    this.calls.push(sql);
    if (sql.includes("SELECT 1 FROM app_offices")) return { rows: [{}], rowCount: 1 };
    if (sql.startsWith("SELECT config,"))
      return { rows: [{ config: this.map, config_version: INITIAL_VERSION }] };
    if (sql.startsWith("SELECT config "))
      return { rows: [{ config: this.map }] };
    if (sql.startsWith("SELECT props"))
      return {
        rows: [{ props: this.props, config_version: this.propsVersion }],
      };
    if (sql.startsWith("UPDATE app_office_props"))
      return this.updateProps(values);
    if (sql.startsWith("UPDATE app_office_map_layouts"))
      return this.updateMap(values);
    return { rows: [] };
  }

  private updateProps(values: unknown[]) {
    this.props = JSON.parse(String(values[1])) as unknown[];
    this.propsVersion += 1;
    return { rows: [{ props: this.props, config_version: this.propsVersion }] };
  }

  private updateMap(values: unknown[]) {
    this.map = JSON.parse(String(values[1])) as unknown;
    return {
      rows: [{ config: this.map, config_version: INITIAL_VERSION + 1 }],
    };
  }

  dependencies() {
    const store = {
      query: this.query.bind(this),
      connect: async () => ({
        query: this.query.bind(this),
        release: () => {
          this.released = true;
        },
      }),
    } as unknown as Pool;
    return { store, role: async () => "user" };
  }
}

test("raw unsafe interaction rejects the actual prop save before normalization or persistence", async () => {
  const seam = new PersistenceSeam();
  const invalid = {
    ...PROP,
    interaction: { kind: "link", title: "Unsafe", url: "javascript:alert(1)" },
  };
  await assert.rejects(
    saveOfficeProps(
      USERNAME,
      OFFICE_ID,
      { configVersion: INITIAL_VERSION, props: [invalid] },
      false,
      seam.dependencies(),
    ),
    /interaction is invalid/,
  );
  assert.equal(seam.calls.length, 0);
});

test("prop save returns interaction metadata and a new version after persistence", async () => {
  const seam = new PersistenceSeam();
  const saved = await saveOfficeProps(
    USERNAME,
    OFFICE_ID,
    { configVersion: INITIAL_VERSION, props: [PROP] },
    false,
    seam.dependencies(),
  );
  assert.deepEqual(saved.props[0]?.interaction, INTERACTION);
  assert.deepEqual(
    readRoomLayout({ layout: { props: seam.props } }).props[0]?.interaction,
    INTERACTION,
  );
  assert.equal(saved.configVersion, INITIAL_VERSION + 1);
  assert.equal(seam.released, true);
});

test("unrelated saves tolerate an existing unsupported prop but reject moving it to another unsupported point", async () => {
  const seam = new PersistenceSeam();
  const monitor = { id: "old-monitor", asset: "vx-gadget-laptop-graphite", x: 0, z: 0, rotation: 0 };
  seam.props = [monitor];
  const save = (props: unknown[]) => saveOfficeProps(USERNAME, OFFICE_ID,
    { configVersion: seam.propsVersion, props }, false, seam.dependencies());
  const saved = await save([monitor, PROP]);
  assert.equal(saved.props.length, 2);
  await assert.rejects(save([{ ...monitor, x: 1 }, PROP]), /needs a table or shelf/);
  const desk = { id: "desk", asset: "vx-desk-computer-oak", x: 0, z: 0, rotation: 0 };
  const elevation = ROOM_PROP_CATALOG.find((item) => item.asset === desk.asset)!.height;
  const supported = { ...monitor, elevation };
  await save([desk, supported, PROP]);
  await assert.rejects(save([supported, PROP]), /would lose its support/);
});

test("stale prop version returns current interaction and does not overwrite it", async () => {
  const seam = new PersistenceSeam();
  seam.propsVersion = CURRENT_PROPS_VERSION;
  await assert.rejects(
    saveOfficeProps(
      USERNAME,
      OFFICE_ID,
      { configVersion: INITIAL_VERSION, props: [] },
      false,
      seam.dependencies(),
    ),
    (error: unknown) => {
      assert.ok(error instanceof OfficePropsVersionConflict);
      assert.deepEqual(error.latest.props[0]?.interaction, INTERACTION);
      assert.equal(error.latest.configVersion, CURRENT_PROPS_VERSION);
      return true;
    },
  );
  assert.equal(
    seam.calls.some((sql) => sql.startsWith("UPDATE app_office_props")),
    false,
  );
  assert.equal(seam.released, true);
});

test("map draft with stale empty props retains latest server interaction metadata", async () => {
  const seam = new PersistenceSeam();
  const dependencies = { ...seam.dependencies(), role: async () => "admin" };
  const saved = await saveOfficeMapLayout(
    USERNAME,
    false,
    OFFICE_ID,
    {
      configVersion: INITIAL_VERSION,
      layout: { props: [], zones: [], walls: [], doors: [] },
    },
    dependencies,
  );
  assert.deepEqual(
    readRoomLayout(saved.config).props[0]?.interaction,
    INTERACTION,
  );
  assert.equal(
    seam.calls.some((sql) => sql.startsWith("UPDATE app_office_props")),
    false,
  );
  assert.equal(seam.released, true);
});

test("maintainers can save office map layouts", async () => {
  const seam = new PersistenceSeam();
  const dependencies = { ...seam.dependencies(), role: async () => "maintainer" };
  const saved = await saveOfficeMapLayout(
    USERNAME,
    true,
    OFFICE_ID,
    { configVersion: INITIAL_VERSION, layout: { props: [], zones: [], walls: [], doors: [] } },
    dependencies,
  );
  assert.equal(saved.configVersion, INITIAL_VERSION + 1);
  assert.ok(seam.calls.some(sql => sql.includes("NOT $4::boolean OR $3::boolean")));
  assert.equal(seam.released, true);
});

test("a map keeps its ground, floors and both sides of its walls, and refuses broken ones", async () => {
  const save = (extra: Record<string, unknown>) => {
    const seam = new PersistenceSeam();
    return saveOfficeMapLayout(USERNAME, false, OFFICE_ID, { configVersion: INITIAL_VERSION, layout: { props: [], zones: [], walls: [], doors: [], ...extra } }, { ...seam.dependencies(), role: async () => "admin" });
  };
  const floor = { id: "lawn", x: 0, z: 0, width: 8, depth: 6, look: "grass" }, wall = { id: "wall", axis: "horizontal", x: 0, z: 10, length: 6, thickness: 0.2, height: 2.6, finish: "stripes", back: { finish: "brick" } };
  const saved = readRoomLayout((await save({ ground: { look: "paving" }, floors: [floor], walls: [wall] })).config);
  assert.deepEqual([saved.ground, saved.floors, saved.walls[0]?.back], [{ look: "paving" }, [floor], { finish: "brick" }]);
  await assert.rejects(save({ floors: [{ ...floor, look: "lava" }] }), /malformed/);
  await assert.rejects(save({ ground: { look: "lava" } }), /malformed/);
  await assert.rejects(save({ floors: [{ ...floor, x: 1000 }] }), /outside/);
  await assert.rejects(save({ floors: Array.from({ length: MAP_LIMITS.floors + 1 }, (_, i) => ({ ...floor, id: `f${i}` })) }), /floors limit/);
});
