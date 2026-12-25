import assert from "node:assert/strict";
import test, { after } from "node:test";
import { createCampusOfficeDraft, type RoomLayoutProp } from "@gammyverse/shared";
import { createTestDatabase, SKIP_WITHOUT_DATABASE } from "../infra/testDatabase.js";

const skip = SKIP_WITHOUT_DATABASE;
const testDatabase = skip ? null : await createTestDatabase();
const { closeDatabase, database, initializeDatabase } = await import("../infra/db.js");
const repository = await import("./repository.js");
const { listOfficeRevisions, restoreOfficeRevision } = await import("./revisions.js");
const { REVISIONS_KEPT } = await import("./revisionStore.js");
const { deleteOffice, listDeletedOffices, restoreDeletedOffice } = await import("./deletedOffices.js");
const { handOverOffice } = await import("./ownership.js");
const { OfficeShareLinks } = await import("./shareLinks.js");
after(async () => { await closeDatabase(); await testDatabase?.remove(); });

const layout = createCampusOfficeDraft({ totalPeople: 20, peoplePerTeam: 5, teamCount: 4, seed: 7 }, "furnished").layout;
const people = ["owner", "admin", "member", "other", "guest"];
async function newOffice() {
  const office = (await repository.createOffice("owner", "History")).id;
  await database!.query("INSERT INTO app_office_memberships(office_id, username, role) VALUES ($1, 'admin', 'admin'), ($1, 'member', 'user'), ($1, 'other', 'user')", [office]);
  await repository.saveOfficeMapLayout("owner", false, office, { configVersion: 1, layout });
  await repository.saveOfficeProps("owner", office, { configVersion: 1, props: layout.props });
  return office;
}
const props = async (office: string) => repository.getOfficeProps("owner", office);
const map = async (office: string) => repository.getOfficeMapLayout("owner", office);
const audit = async (action: string, target: string) => (await database!.query<{ actor_username: string; metadata: Record<string, unknown> }>("SELECT actor_username, metadata FROM app_maintainer_audit WHERE action = $1 AND target_id = $2 ORDER BY id", [action, target])).rows;

test("setup", { skip }, async () => {
  await initializeDatabase();
  await database!.query("INSERT INTO app_users(username, password_salt, password_hash) SELECT unnest($1::text[]), 'x', 'x'", [people]);
});

test("a member cannot empty the office, neither at once nor in small steps, and an owner can", { skip }, async () => {
  const office = await newOffice(), before = await props(office);
  await assert.rejects(repository.saveOfficeProps("member", office, { configVersion: before.configVersion, props: [] }), /Members can remove up to 50 items/);
  const remove = (username: string, list: RoomLayoutProp[]) => repository.applyOfficePropOps(username, office, { ops: list.map((prop) => ({ op: "remove", id: prop.id })) });
  // Loose items stand on others, so only what stands on the floor by itself is taken here.
  const loose = before.props.filter((prop) => prop.id.startsWith("campus") && /tree|bush|bench/.test(prop.asset));
  const steps = Array.from({ length: 6 }, (_, i) => loose.slice(i * 20, i * 20 + 20)).filter((step) => step.length === 20);
  assert.ok(steps.length >= 4, `the test needs 80 loose items, found ${loose.length}`);
  const outcomes = await Promise.allSettled(steps.map((step) => remove("member", step)));
  assert.equal(outcomes.filter((outcome) => outcome.status === "fulfilled").length, 2, "two steps of 20 fit into 50, also when all come at the same moment");
  assert.equal((await props(office)).props.length, before.props.length - 40);
  const refused = steps[outcomes.findIndex((outcome) => outcome.status === "rejected")]!;
  assert.equal((await remove("other", refused)).applied, 20, "another member has an own count");
  const now = await props(office);
  assert.equal((await repository.saveOfficeProps("owner", office, { configVersion: now.configVersion, props: [] })).props.length, 0);
});

test("the owner brings the furniture back as it was; a member cannot, and the wrong step can be undone too", { skip }, async () => {
  const office = await newOffice(), before = await props(office);
  await repository.saveOfficeProps("admin", office, { configVersion: before.configVersion, props: [] });
  assert.equal((await props(office)).props.length, 0);
  await assert.rejects(listOfficeRevisions("member", false, office), /Only the office owner/);
  await assert.rejects(listOfficeRevisions("guest", false, office), /Only the office owner/);
  const [version] = await listOfficeRevisions("owner", false, office);
  assert.deepEqual([version!.kind, version!.itemCount, version!.replacedBy], ["props", before.props.length, "admin"]);
  await assert.rejects(restoreOfficeRevision("member", false, office, version!.id), /Only the office owner/);
  const elsewhere = await newOffice();
  await assert.rejects(restoreOfficeRevision("owner", false, elsewhere, version!.id), /no longer available/, "a version belongs to one office");
  await assert.rejects(restoreOfficeRevision("owner", false, office, "1 OR 1=1"), /no longer available/);
  await restoreOfficeRevision("owner", false, office, version!.id);
  const after = await props(office);
  assert.deepEqual(after.props, before.props);
  assert.ok(after.configVersion > before.configVersion + 1, "open editors must see a new version");
  assert.deepEqual((await audit("office.version_restored", office)).map((row) => row.metadata.kind), ["props"]);
  await repository.applyOfficePropOps("owner", office, { ops: after.props.filter((prop) => /tree/.test(prop.asset)).slice(0, 12).map((prop) => ({ op: "remove", id: prop.id })) });
  assert.equal((await listOfficeRevisions("owner", false, office))[0]!.itemCount, before.props.length, "a large change is kept, also right after another one");
});

test("the map comes back with its rooms and with the people at their desks", { skip }, async () => {
  const office = await newOffice(), saved = await map(office);
  const zones = layout.zones.filter((zone) => zone.kind === "private");
  await repository.claimOfficeDeskZone("member", office, zones[0]!.id);
  await repository.claimOfficeDeskZone("other", office, zones[1]!.id);
  const claimed = await map(office);
  await repository.saveOfficeMapLayout("admin", false, office, { configVersion: claimed.configVersion, layout: { dimensions: layout.dimensions, zones: [], walls: [], doors: [] } });
  assert.equal((await map(office)).config.layout.zones.length, 0);
  await repository.removeOfficeMember("owner", false, office, "other");
  const version = (await listOfficeRevisions("admin", false, office)).find((entry) => entry.kind === "map")!;
  assert.equal(version.itemCount, layout.zones.length);
  await restoreOfficeRevision("admin", false, office, version.id);
  const back = (await map(office)).config.layout;
  const plain = (list: typeof back.zones) => list.map(({ ownerUsername: _owner, name: _name, ...zone }) => zone);
  assert.deepEqual(plain(back.zones), plain(saved.config.layout.zones));
  assert.equal(back.walls.length, saved.config.layout.walls.length);
  assert.equal(back.props.length, layout.props.length);
  assert.equal(back.zones.find((zone) => zone.id === zones[0]!.id)!.ownerUsername, "member");
  assert.equal(back.zones.find((zone) => zone.id === zones[1]!.id)!.ownerUsername ?? null, null, "a former member gets no desk");
});

test("many quick saves cannot push the good state of the day out", { skip }, async () => {
  const office = await newOffice();
  await database!.query("DELETE FROM app_office_revisions WHERE office_id = $1", [office]);
  const old = (days: number, count: number) => database!.query("INSERT INTO app_office_revisions(office_id, kind, version, content, item_count, replaced_by, replaced_at) VALUES ($1, 'props', 1, '[]', $3, 'old', date_trunc('day', now()) - $2 * interval '1 day' + interval '9 hours')", [office, days, count]);
  await old(40, 40); await old(20, 20); await old(20, 21); await old(3, 3);
  const { keepRevision } = await import("./revisionStore.js");
  const client = await database!.connect();
  try {
    for (let i = 0; i < REVISIONS_KEPT + 30; i++) await keepRevision(client, { officeId: office, kind: "props", replacedBy: `save ${i}`, always: true });
    await keepRevision(client, { officeId: office, kind: "props", replacedBy: "too soon", always: false });
  } finally { client.release(); }
  const rows = (await database!.query<{ replaced_by: string; item_count: number }>("SELECT replaced_by, item_count FROM app_office_revisions WHERE office_id = $1 AND kind = 'props' ORDER BY id", [office])).rows;
  assert.deepEqual(rows.filter((row) => row.replaced_by === "old").map((row) => row.item_count), [20, 3], "the first of each day for a month");
  const saves = rows.filter((row) => row.replaced_by !== "old");
  assert.equal(saves[0]!.replaced_by, "save 0", "the first of this hour stays");
  assert.ok(saves.length >= REVISIONS_KEPT && saves.length <= REVISIONS_KEPT + 2);
  assert.equal(saves.some((row) => row.replaced_by === "too soon"), false);
});

test("a deleted office disappears for everybody and comes back complete for 30 days", { skip }, async () => {
  const office = await newOffice(), before = await props(office);
  await assert.rejects(deleteOffice("admin", false, office), /Only the office owner/);
  const { token } = await new OfficeShareLinks(database).create("owner", office), invite = await repository.createOfficeInvite("owner", false, office, "guest", "user");
  await deleteOffice("owner", false, office);
  assert.equal(await repository.getOfficeRole("member", office), null);
  assert.equal(await repository.getOfficeRole("owner", office, true), null);
  await assert.rejects(repository.getOfficeProps("owner", office), /access denied/);
  assert.equal((await repository.listOffices("owner")).some((entry) => entry.id === office), false);
  assert.deepEqual((await listDeletedOffices("member", false)).map((entry) => entry.id), [], "members do not see it");
  await assert.rejects(new OfficeShareLinks(database).accept("guest", { token }), /invalid or expired/);
  await assert.rejects(repository.acceptOfficeInvite("guest", invite.token), /not available/);
  await assert.rejects(repository.claimOfficeDeskZone("member", office, layout.zones.find((zone) => zone.kind === "private")!.id), /access denied|not found/i);
  await assert.rejects(handOverOffice("owner", false, office, "member"), /Only the office owner or a maintainer/);
  await assert.rejects(listOfficeRevisions("owner", false, office), /Only the office owner/);
  const [deleted] = await listDeletedOffices("owner", false);
  assert.equal(deleted!.id, office);
  assert.equal(Math.round((Date.parse(deleted!.removedAt) - Date.parse(deleted!.deletedAt)) / 86_400_000), 30);
  await assert.rejects(restoreDeletedOffice("admin", false, office), /can no longer be brought back/);
  assert.equal(await restoreDeletedOffice("owner", false, office), "History");
  assert.deepEqual((await props(office)).props, before.props);
  assert.equal(await repository.getOfficeRole("member", office), "user");
  await deleteOffice("owner", false, office);
  await database!.query("UPDATE app_offices SET purge_after = now() - interval '1 second' WHERE id = $1", [office]);
  await assert.rejects(restoreDeletedOffice("owner", false, office), /can no longer be brought back/);
  assert.deepEqual([(await audit("office.deleted", office)).length, (await audit("office.restored", office)).length], [2, 1]);
});

test("after a removal the old share link works for nobody, and a new one is recorded", { skip }, async () => {
  const office = await newOffice(), links = new OfficeShareLinks(database);
  const { token } = await links.create("owner", office);
  await links.accept("guest", { token });
  assert.deepEqual((await audit("office_member.joined", "guest")).map((row) => row.metadata), [{ officeId: office, via: "share_link" }]);
  await links.accept("guest", { token });
  assert.equal((await audit("office_member.joined", "guest")).length, 1, "opening the link again is not joining again");
  // Somebody who leaves alone must not be able to switch the link off for the others.
  await repository.removeOfficeMember("guest", false, office, "guest");
  await links.accept("guest", { token });
  const own = await repository.createOfficeInvite("admin", false, office, undefined, "user");
  await repository.createOfficeInvite("owner", false, office, undefined, "user");
  assert.deepEqual(await repository.removeOfficeMember("owner", false, office, "guest"), { revokedShareLinks: 1 });
  await assert.rejects(links.accept("guest", { token }), /invalid or expired/);
  await database!.query("INSERT INTO app_users(username, password_salt, password_hash) VALUES ('guest-new', 'x', 'x')");
  await assert.rejects(links.accept("guest-new", { token }), /invalid or expired/, "a new account does not help");
  assert.equal(await repository.getOfficeRole("guest", office), null);
  assert.deepEqual((await audit("office_member.removed", "guest")).at(-1)!.metadata, { officeId: office, previousRole: "user", revokedShareLinks: 1 });
  await repository.removeOfficeMember("owner", false, office, "admin");
  await assert.rejects(repository.acceptOfficeInvite("admin", own.token), /invalid or expired/, "a link the removed admin kept back");
  const personal = await repository.createOfficeInvite("owner", false, office, "guest", "user");
  assert.equal(await repository.acceptOfficeInvite("guest", personal.token), office, "a personal invitation lets the person back in");
  assert.deepEqual((await audit("office_member.joined", "guest")).at(-1)!.metadata, { officeId: office, via: "invite" });
});

test("only the owner or a maintainer hands an office over, only to a member, and nothing else can change the owner", { skip }, async () => {
  const office = await newOffice();
  await assert.rejects(handOverOffice("admin", false, office, "admin"), /Only the office owner or a maintainer/);
  await assert.rejects(handOverOffice("member", false, office, "member"), /Only the office owner or a maintainer/);
  await assert.rejects(handOverOffice("owner", false, office, "guest"), /Choose a member/);
  await assert.rejects(handOverOffice("owner", false, office, "owner"), /already/);
  await assert.rejects(database!.query("UPDATE app_offices SET owner_username = 'member' WHERE id = $1", [office]), /handing the office over/);
  await handOverOffice("owner", false, office, "Member");
  assert.deepEqual([await repository.getOfficeRole("member", office), await repository.getOfficeRole("owner", office)], ["owner", "admin"]);
  await repository.setOfficeMemberRole("member", false, office, "other", "admin");
  await assert.rejects(repository.setOfficeMemberRole("owner", false, office, "other", "user"), /Only the owner or maintainer/);
  // The owner left the company and is suspended: a maintainer hands the office on.
  await database!.query("UPDATE app_users SET suspended_at = now() WHERE username = 'member'");
  await handOverOffice("boss", true, office, "other");
  assert.equal(await repository.getOfficeRole("other", office), "owner");
  await assert.rejects(handOverOffice("other", false, office, "member"), /suspended/);
  assert.deepEqual((await audit("office.owner_changed", office)).map((row) => row.metadata), [{ fromOwner: "owner", toOwner: "member" }, { fromOwner: "member", toOwner: "other" }]);
  await database!.query("UPDATE app_users SET suspended_at = NULL WHERE username = 'member'");
});

test("a smaller map is refused while furniture stands outside, and furniture outside never blocks other changes", { skip }, async () => {
  const office = await newOffice(), current = await map(office);
  const size = layout.dimensions!, smaller = { width: 60, depth: 60 };
  const outside = layout.props.filter((prop) => Math.abs(prop.x) > 35 || Math.abs(prop.z) > 35);
  const small = { dimensions: smaller, zones: [], walls: [], doors: [] };
  await assert.rejects(repository.saveOfficeMapLayout("owner", false, office, { configVersion: current.configVersion, layout: small }), /items stand outside the 60 × 60 m office boundary/);
  // An office that was cut before this rule existed.
  await database!.query("UPDATE app_office_map_layouts SET config = $2 WHERE office_id = $1", [office, JSON.stringify({ version: 1, layout: { ...small, props: [] } })]);
  const free = outside.find((prop) => /tree|bush/.test(prop.asset))!;
  assert.equal((await repository.applyOfficePropOps("member", office, { ops: [{ op: "remove", id: free.id }] })).applied, 1, "what is outside can be removed");
  const inside = layout.props.find((prop) => /tree|bush|chair/.test(prop.asset) && !outside.includes(prop) && Math.abs(prop.x) < 25 && Math.abs(prop.z) < 25)!;
  assert.equal((await repository.applyOfficePropOps("member", office, { ops: [{ op: "remove", id: inside.id }] })).applied, 1, "what is inside can be changed");
  await assert.rejects(repository.applyOfficePropOps("member", office, { ops: [{ op: "upsert", prop: { ...free, id: "new-outside" } }] }), /outside the 60 × 60 m/);
  const now = await map(office);
  await repository.saveOfficeMapLayout("owner", false, office, { configVersion: now.configVersion, layout: { ...small, spawnPoint: undefined } });
  await repository.saveOfficeMapLayout("owner", false, office, { configVersion: now.configVersion + 1, layout: { ...small, dimensions: size } });
});
