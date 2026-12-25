import assert from "node:assert/strict";
import test from "node:test";
import type { Pool } from "pg";
import { keepStoredGround, MAP_LIMITS, ROOM_PROP_CATALOG, readRoomLayout, withExplicitGround, type RoomLayout } from "@gammyverse/shared";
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

/** Saves one map after another in the same office. */
function mapEditor(stored: Partial<RoomLayout> = {}) {
  const seam = new PersistenceSeam(), empty = { version: 1 as const, dimensions: { width: 60, depth: 60 }, props: [], zones: [], walls: [], doors: [] };
  seam.map = { version: 1, layout: { ...empty, ...stored } };
  const save = async (layout: Record<string, unknown>, complete?: typeof keepStoredGround) => {
    await saveOfficeMapLayout(USERNAME, false, OFFICE_ID, { configVersion: INITIAL_VERSION, layout: { ...empty, ...layout } }, { ...seam.dependencies(), role: async () => "admin" }, complete);
    return readRoomLayout(seam.map);
  };
  return { seam, save };
}
const GROUND = { look: "grass" as const }, HILL = { id: "hill", x: 0, z: -10, width: 8, depth: 7, look: "grass" as const, rise: 1 };
const ROOM = {
  zones: [{ id: "blue", name: "Blue room", kind: "meeting" as const, x: 0, z: -10, width: 6, depth: 6, color: "#8ecae6" }],
  walls: [{ id: "blue-south", axis: "horizontal" as const, x: 0, z: -7, length: 6, thickness: 0.2, height: 2.4, finish: "stripes" as const, back: { finish: "brick" as const } }],
  doors: [{ id: "blue-entrance-1", wallId: "blue-south", offset: 0, width: 1.2, kind: "door" as const, leaves: 1 as const }],
};

test("a map whose floors would hold up the server is refused before anything is worked out", async () => {
  const { seam, save } = mapEditor(), started = performance.now();
  const huge = Array.from({ length: 600 }, (_, i) => ({ id: `f${i}`, x: 0, z: 0, width: 1000, depth: 1000, look: "grass", rise: 1 }));
  await assert.rejects(save({ dimensions: { width: 1000, depth: 1000 }, ground: GROUND, floors: huge }), /too many overlapping floors/);
  const lakes = Array.from({ length: 300 }, (_, i) => ({ id: `f${i}`, x: i % 2 ? (i * 37) % 180 - 90 : 0, z: 0, width: i % 2 ? 5 : 200, depth: i % 2 ? 8 : 250, look: i % 2 ? "paving" : "water", shape: "round" }));
  await assert.rejects(save({ dimensions: { width: 200, depth: 250 }, ground: GROUND, floors: lakes }), /too many overlapping floors/);
  assert.ok(performance.now() - started < 3000, "without a limit each of them takes many seconds");
  assert.equal(seam.calls.some((sql) => sql.startsWith("UPDATE")), false);
});

test("a page from before the painted ground does not delete it, a page that says so does", async () => {
  const { save } = mapEditor({ ground: GROUND, floors: [HILL], ...ROOM, zones: [], doors: [] });
  const [wall] = ROOM.walls, { finish: _finish, back: _back, ...plainWall } = wall!;
  const kept = await save({ walls: [plainWall], spawnPoint: { x: 10, z: 10 } }, keepStoredGround);
  assert.deepEqual([kept.ground, kept.floors, kept.walls, kept.spawnPoint], [GROUND, [HILL], [wall], { x: 10, z: 10 }]);
  const removed = await save(withExplicitGround({ ...kept, ground: undefined, floors: undefined }), keepStoredGround);
  assert.deepEqual([removed.ground, removed.floors], [undefined, undefined]);
});

test("a version from before the first pond, or from before the painted ground, comes back exactly as it was", async () => {
  const pond = { id: "pond", x: 15, z: 10, width: 8, depth: 6, look: "water" as const }, [wall] = ROOM.walls, { finish: _finish, back: _back, ...plainWall } = wall!;
  const { zones, doors } = ROOM, now = { ground: GROUND, floors: [pond], zones, doors, walls: [wall!] };
  // Stored maps do not name an empty ground or empty floors.
  for (const older of [{ ground: GROUND, zones, doors, walls: [wall!] }, { zones, doors, walls: [plainWall] }]) {
    const { ground, floors, walls } = await mapEditor(now).save(older);
    assert.deepEqual({ ground, floors, walls }, { ground: "ground" in older ? GROUND : undefined, floors: undefined, walls: older.walls });
  }
});

test("a pond or a hill before the only door is refused; a door that was blocked before stops no other edit", async () => {
  const { save } = mapEditor({ ground: GROUND, ...ROOM }), pond = { id: "pond", x: 0, z: -5, width: 8, depth: 3, look: "water" };
  await assert.rejects(save({ ground: GROUND, ...ROOM, floors: [pond] }), /entrance is blocked: Blue room/);
  await assert.rejects(save({ ground: GROUND, ...ROOM, floors: [HILL] }), /entrance is blocked: Blue room/);
  const { asset, width, depth } = ROOM_PROP_CATALOG.find((item) => item.asset === "vx-wardrobe-oak")!, wardrobe = { id: "wardrobe", asset, width, depth, x: 0, z: -5.5, rotation: 0, collision: true };
  await assert.rejects(mapEditor({ ground: GROUND, ...ROOM, props: [wardrobe] }).save({ ground: GROUND, ...ROOM, floors: [pond] }), /entrance is blocked: Blue room/, "also where furniture stands near the door");
  const old = mapEditor({ ground: GROUND, ...ROOM, floors: [pond as never] });
  assert.equal((await old.save({ ground: GROUND, ...ROOM, floors: [pond], zones: [{ ...ROOM.zones[0], name: "Green room" }] })).zones[0]!.name, "Green room");
});

test("a map on which nobody can arrive is refused", async () => {
  const { save } = mapEditor(), pond = { id: "pond", x: 0, z: 0, width: 12, depth: 10, look: "water", shape: "round" }, spawnPoint = { x: 12, z: 12 };
  await assert.rejects(save({ ground: GROUND, floors: [pond] }), /Set a spawn point/);
  assert.deepEqual((await save({ ground: GROUND, floors: [pond], spawnPoint })).spawnPoint, spawnPoint);
  await assert.rejects(save({ ground: GROUND, floors: [{ ...HILL, x: 12, z: 12, width: 6, depth: 6, rise: 2 }], spawnPoint }), /cannot walk away/);
});
