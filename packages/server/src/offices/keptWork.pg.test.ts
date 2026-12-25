import assert from "node:assert/strict";
import test, { after } from "node:test";
import { createCampusOfficeDraft, readRoomLayout, type RoomLayout } from "@gammyverse/shared";
import { createTestDatabase, SKIP_WITHOUT_DATABASE } from "../infra/testDatabase.js";

const skip = SKIP_WITHOUT_DATABASE;
const testDatabase = skip ? null : await createTestDatabase();
const { closeDatabase, database, initializeDatabase } = await import("../infra/db.js");
const repository = await import("./repository.js");
const { listOfficeRevisions, restoreOfficeRevision } = await import("./revisions.js");
const { keepRevision } = await import("./revisionStore.js");
const { keepUnsavedWork, SET_ASIDE_KEPT } = await import("./keptWork.js");
after(async () => { await closeDatabase(); await testDatabase?.remove(); });

const layout = createCampusOfficeDraft({ totalPeople: 20, peoplePerTeam: 5, teamCount: 4, seed: 7 }, "furnished").layout;
async function newOffice() {
  const office = (await repository.createOffice("owner", "Kept")).id;
  await database!.query("INSERT INTO app_office_memberships(office_id, username, role) VALUES ($1, 'admin', 'admin'), ($1, 'member', 'user')", [office]);
  await repository.saveOfficeMapLayout("owner", false, office, { configVersion: 1, layout });
  await repository.saveOfficeProps("owner", office, { configVersion: 1, props: layout.props });
  return office;
}
const mapOf = async (office: string) => { const { config, configVersion } = await repository.getOfficeMapLayout("owner", office); return { layout: readRoomLayout(config), configVersion }; };
const renamed = (map: RoomLayout, name: string): RoomLayout => ({ ...map, zones: map.zones.map((zone, index) => index === 0 ? { ...zone, name } : zone) });
const firstRoom = async (office: string) => (await mapOf(office)).layout.zones[0]!.name;

test("setup", { skip }, async () => {
  await initializeDatabase();
  await database!.query("INSERT INTO app_users(username, nickname, password_salt, password_hash) VALUES ('owner', 'Ann', 'x', 'x'), ('admin', NULL, 'x', 'x'), ('member', NULL, 'x', 'x')");
});

test("two people change the map: the second hears who was first, and the unsaved map waits beside the earlier versions", { skip }, async () => {
  const office = await newOffice(), { layout: opened, configVersion } = await mapOf(office);
  await repository.saveOfficeMapLayout("owner", false, office, { configVersion, layout: renamed(opened, "Ann's name") });
  const mine = renamed(opened, "My half hour");
  await assert.rejects(repository.saveOfficeMapLayout("admin", false, office, { configVersion, layout: mine }), (error: unknown) => {
    assert.ok(error instanceof repository.OfficeMapVersionConflict);
    assert.equal(error.latest.changedBy, "Ann", "by name, not by sign-in name");
    return true;
  });
  const kept = await keepUnsavedWork("admin", false, office, "map", { layout: mine });
  assert.equal(await firstRoom(office), "Ann's name", "nobody in the office sees a change");
  const [version] = await listOfficeRevisions("owner", false, office);
  assert.deepEqual([version!.id, version!.kind, version!.setAside, version!.replacedBy, version!.itemCount], [kept.id, "map", true, "admin", opened.zones.length]);
  await restoreOfficeRevision("admin", false, office, kept.id);
  assert.equal(await firstRoom(office), "My half hour");
  const [before] = await listOfficeRevisions("owner", false, office);
  assert.equal(before!.setAside, false, "and the map of the first person is kept in turn");
});

test("nobody is named when the last save is not known, because an empty map is not kept", { skip }, async () => {
  const office = await newOffice(), { layout: opened, configVersion } = await mapOf(office);
  await repository.saveOfficeMapLayout("owner", false, office, { configVersion, layout: { ...opened, zones: [], walls: [], doors: [] } });
  await repository.saveOfficeMapLayout("admin", false, office, { configVersion: configVersion + 1, layout: opened });
  await assert.rejects(repository.saveOfficeMapLayout("admin", false, office, { configVersion, layout: opened }), (error: unknown) => {
    assert.ok(error instanceof repository.OfficeMapVersionConflict);
    assert.equal(error.latest.changedBy, null, "Ann emptied it, but she was not the last");
    return true;
  });
});

test("kept furniture is checked like a save when it comes back", { skip }, async () => {
  const office = await newOffice(), sofa = layout.props.find((prop) => prop.id.startsWith("campus"))!;
  const fewer = layout.props.filter((prop) => /tree/.test(prop.asset)).slice(0, 5);
  const good = await keepUnsavedWork("admin", false, office, "props", { layout: { props: fewer } });
  await restoreOfficeRevision("admin", false, office, good.id);
  assert.deepEqual((await repository.getOfficeProps("owner", office)).props.map((prop) => prop.id), fewer.map((prop) => prop.id));
  const outside = await keepUnsavedWork("admin", false, office, "props", { layout: { props: [{ ...sofa, id: "far", x: 4000 }] } });
  await assert.rejects(restoreOfficeRevision("admin", false, office, outside.id), /outside/);
});

test("many saves do not push kept work out, a new piece pushes only the oldest kept one, and only the leaders may keep", { skip }, async () => {
  const office = await newOffice(), { layout: map } = await mapOf(office);
  const first = await keepUnsavedWork("admin", false, office, "map", { layout: map });
  for (let i = 0; i < 70; i++) await keepRevision(database!, { officeId: office, kind: "map", replacedBy: "owner", always: true });
  const ids = async () => (await listOfficeRevisions("owner", false, office)).filter((version) => version.setAside).map((version) => version.id);
  assert.deepEqual(await ids(), [first.id]);
  for (let i = 0; i < SET_ASIDE_KEPT; i++) await keepUnsavedWork("admin", false, office, "map", { layout: map });
  assert.equal((await ids()).length, SET_ASIDE_KEPT);
  assert.ok(!(await ids()).includes(first.id));
  await assert.rejects(keepUnsavedWork("member", false, office, "map", { layout: map }), /Only the office owner/);
  await assert.rejects(keepUnsavedWork("admin", false, office, "map", { layout: { ...map, zones: [{ id: 5 }] } }), /could not be read/);
  await assert.rejects(keepUnsavedWork("admin", false, office, "map", { layout: { ...map, ground: { of: "another kind" } } }), /could not be read/, "a map without its ground is half a map");
  await assert.rejects(keepUnsavedWork("admin", false, office, "anything", { layout: map }), /not found/);
});
