import assert from "node:assert/strict";
import test, { after } from "node:test";
import type { Pool } from "pg";
import { countMeetingRoomSeats, generateVillage, readRoomLayout, teamHouses, tenTeamVillageEntries, type RoomLayout } from "@gammyverse/shared";
import { createTestDatabase, SKIP_WITHOUT_DATABASE } from "../infra/testDatabase.js";

const testDatabase = SKIP_WITHOUT_DATABASE ? null : await createTestDatabase();
const { database, initializeDatabase, closeDatabase } = await import("../infra/db.js");
const repository = await import("./repository.js");
const { saveOfficeMapLayout, saveOfficeProps } = repository;
const { listOfficeRevisions, restoreOfficeRevision } = await import("./revisions.js");
after(async () => {
  await closeDatabase();
  await testDatabase?.remove();
});
if (testDatabase) await initializeDatabase();

/** Every design finds a place for everything it draws. */
const MAX_LEFT_OUT = 0;

/** Keeps what is saved, as the two tables would. */
function officeStore() {
  const saved: { map: unknown; props: unknown[] } = { map: null, props: [] };
  const query = async (sql: string, values: unknown[] = []): Promise<{ rows: unknown[]; rowCount: number }> => {
    const json = values.find(
      (value): value is string => typeof value === "string" && value.startsWith(sql.includes("app_office_props") ? "[" : "{"),
    );
    if (/app_office_memberships|app_offices/.test(sql) && sql.trimStart().startsWith("SELECT"))
      return { rows: [{ role: "owner", username: "mali" }], rowCount: 1 };
    if (sql.startsWith("SELECT config ")) return { rows: saved.map ? [{ config: saved.map }] : [], rowCount: 1 };
    if (sql.startsWith("SELECT props")) return { rows: [{ props: saved.props, config_version: 1 }], rowCount: 1 };
    if (sql.startsWith("UPDATE app_office_props") && json) {
      saved.props = JSON.parse(json) as unknown[];
      return { rows: [{ props: saved.props, config_version: 2 }], rowCount: 1 };
    }
    if (/^(INSERT INTO|UPDATE) app_office_map_layouts/.test(sql)) {
      if (json) saved.map = JSON.parse(json);
      return { rows: [{ config: saved.map, config_version: 2 }], rowCount: 1 };
    }
    if (sql.includes("app_office_map_layouts")) return { rows: [{ config: saved.map ?? {}, config_version: 1 }], rowCount: 1 };
    return { rows: [], rowCount: 0 };
  };
  const store = { query, connect: async () => ({ query, release: () => {} }) } as unknown as Pool;
  return { store, role: async () => "owner" as const, saved };
}

test("the server accepts the generated village of every company size as it is", async () => {
  for (const [teamCount, peoplePerTeam, seed] of [
    [1, 4, 1],
    [4, 8, 7],
    [8, 8, 7],
    [10, 10, 3],
    [5, 24, 1],
    [20, 30, 7],
    [20, 10, 7],
    [20, 50, 7],
  ] as const) {
    const { layout, leftOut } = generateVillage({ teamCount, peoplePerTeam, seed }),
      dependencies = officeStore(),
      size = `${teamCount} × ${peoplePerTeam}`;
    await assert.doesNotReject(saveOfficeMapLayout("mali", false, "office", { configVersion: 1, layout }, dependencies), size);
    const saved = await saveOfficeProps("mali", "office", { configVersion: 1, props: layout.props }, false, dependencies);
    assert.equal(saved.props.length, layout.props.length, size);
    assert.ok(leftOut.length <= layout.props.length * MAX_LEFT_OUT, `${size}: ${leftOut.join("; ")}`);
  }
});

test("the server persistence boundary keeps all rooms, labels and furniture of the opted-in 140-person village", async () => {
  const { layout, leftOut } = generateVillage({ teamCount: 10, peoplePerTeam: 14, variant: "ten-teams-fourteen", seed: 7 });
  const dependencies = officeStore();
  await saveOfficeMapLayout("mali", false, "office", { configVersion: 1, layout }, dependencies);
  await saveOfficeProps("mali", "office", { configVersion: 1, props: layout.props }, false, dependencies);
  const saved = { ...readRoomLayout(dependencies.saved.map), props: dependencies.saved.props as RoomLayout["props"] };
  assert.deepEqual(leftOut, []);
  assertTenTeams(saved);
});

function assertTenTeams(layout: RoomLayout) {
  assert.equal(layout.zones.filter((zone) => zone.kind === "private").length, 140);
  const capacity = countMeetingRoomSeats(layout.zones, layout.props);
  for (let team = 1; team <= 10; team += 1) assert.equal(capacity[`team-${team}-table`], 14);
  assert.deepEqual(
    teamHouses(layout).map((house) => house.name),
    Array.from({ length: 10 }, (_, index) => `${String(index + 1).padStart(2, "0")} Team`),
  );
  assert.equal(tenTeamVillageEntries(layout).length, 10);
}

test(
  "test PostgreSQL saves the whole 140-person village and restores its real map and props revisions",
  { skip: SKIP_WITHOUT_DATABASE },
  async () => {
    await database!.query("INSERT INTO app_users(username,password_salt,password_hash) VALUES('mali','x','x'),('member','x','x')");
    const office = await repository.createOffice("mali", "Ten-team save and restore");
    await database!.query("INSERT INTO app_office_memberships(office_id,username,role) VALUES($1,'member','user')", [office.id]);
    const { layout } = generateVillage({ teamCount: 10, peoplePerTeam: 14, variant: "ten-teams-fourteen", seed: 7 });
    const map = await saveOfficeMapLayout("mali", false, office.id, { configVersion: 1, layout });
    const props = await saveOfficeProps("mali", office.id, { configVersion: 1, props: layout.props });
    const savedLayout = async () => {
      const map = await repository.getOfficeMapLayout("mali", office.id);
      const props = await repository.getOfficeProps("mali", office.id);
      return { ...readRoomLayout(map.config), props: props.props };
    };
    const before = await savedLayout();
    assertTenTeams(before);
    assert.equal(before.props.length, layout.props.length);
    await saveOfficeMapLayout("mali", false, office.id, {
      configVersion: map.configVersion,
      layout: { ...layout, zones: [], walls: [], doors: [] },
    });
    await saveOfficeProps("mali", office.id, { configVersion: props.configVersion, props: [] });
    const versions = await listOfficeRevisions("mali", false, office.id);
    const mapVersion = versions.find((version) => version.kind === "map")!;
    const propsVersion = versions.find((version) => version.kind === "props")!;
    assert.ok(mapVersion && propsVersion);
    await assert.rejects(restoreOfficeRevision("member", false, office.id, mapVersion.id), /Only the office owner/);
    await assert.rejects(restoreOfficeRevision("member", false, office.id, propsVersion.id), /Only the office owner/);
    assert.equal((await savedLayout()).zones.length, 0);
    await restoreOfficeRevision("mali", false, office.id, mapVersion.id);
    await restoreOfficeRevision("mali", false, office.id, propsVersion.id);
    const restored = await savedLayout();
    assertTenTeams(restored);
    assert.deepEqual(restored, before);
  },
);
