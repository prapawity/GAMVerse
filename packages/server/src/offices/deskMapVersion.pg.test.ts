import assert from "node:assert/strict";
import test, { after } from "node:test";
import { createCampusOfficeDraft, readRoomLayout } from "@gammyverse/shared";
import { createTestDatabase, SKIP_WITHOUT_DATABASE } from "../infra/testDatabase.js";

const skip = SKIP_WITHOUT_DATABASE;
const testDatabase = skip ? null : await createTestDatabase();
const { closeDatabase, database, initializeDatabase } = await import("../infra/db.js");
const repository = await import("./repository.js");
const { DeskRepository } = await import("./deskRepository.js");
const { readOfficeMapProjection } = await import("./officeMapProjection.js");
const { DeskAssignmentTransaction } = await import("./deskAssignmentRepository.js");
const { tokenHash } = await import("../infra/tokenHash.js");
after(async () => { await closeDatabase(); await testDatabase?.remove(); });

const layout = createCampusOfficeDraft({ totalPeople: 20, peoplePerTeam: 5, teamCount: 4, seed: 7 }, "furnished").layout;
async function newOffice() {
  const office = (await repository.createOffice("owner", "Desks")).id;
  await database!.query("INSERT INTO app_office_memberships(office_id, username, role) VALUES ($1, 'admin', 'admin'), ($1, 'member', 'user'), ($1, 'other', 'user')", [office]);
  await repository.saveOfficeMapLayout("owner", false, office, { configVersion: 1, layout });
  return office;
}
const ownersOf = (config: unknown) => readRoomLayout(config).zones.filter((zone) => zone.ownerUsername).map((zone) => zone.ownerUsername);

test("setup", { skip }, async () => {
  await initializeDatabase();
  await database!.query("INSERT INTO app_users(username, password_salt, password_hash) SELECT unnest($1::text[]), 'x', 'x'", [["owner", "admin", "member", "other"]]);
  await database!.query("INSERT INTO app_sessions(username, token_hash, expires_at) VALUES ('admin', $1, now() + interval '1 hour')", [tokenHash("desk-origin-admin-token")]);
});

test("a colleague who takes or leaves a desk does not stop the unsaved map of an admin", { skip }, async () => {
  const office = await newOffice();
  const opened = await repository.getOfficeMapLayout("admin", office);
  const draft = readRoomLayout(opened.config);
  draft.zones = draft.zones.map((zone, index) => index === 0 ? { ...zone, name: "Half an hour of work" } : zone);
  const desks = new DeskRepository(), { desks: free } = await desks.list("member", office);
  await desks.change("member", office, { deskId: free[0]!.id }, true);
  await desks.change("other", office, { deskId: free[1]!.id }, true);
  await desks.change("other", office, { deskId: free[1]!.id }, false);
  const saved = await repository.saveOfficeMapLayout("admin", false, office, { configVersion: opened.configVersion, layout: draft });
  assert.equal(readRoomLayout(saved.config).zones[0]!.name, "Half an hour of work");
  assert.deepEqual(ownersOf(saved.config), ["member"], "the saved map has the owners of now, not those of the draft");
  assert.equal(saved.configVersion, opened.configVersion + 1);
  await assert.rejects(repository.saveOfficeMapLayout("owner", false, office, { configVersion: opened.configVersion, layout: draft }), /changed/i, "two people who change the map still meet a conflict");
});

test("every change of a desk or of the map raises the version of the desks, so live screens never step back", { skip }, async () => {
  const office = await newOffice(), desks = new DeskRepository();
  const seen: number[] = [];
  const look = async () => {
    const [list, map, room] = [await desks.list("owner", office), await repository.getOfficeMapLayout("owner", office), await readOfficeMapProjection(database, office)];
    assert.deepEqual([map.desksVersion, room.desksVersion], [list.configVersion, list.configVersion], "all three name the same version");
    seen.push(list.configVersion);
    return list;
  };
  const { desks: free } = await look();
  await desks.change("member", office, { deskId: free[0]!.id }, true); await look();
  const map = await repository.getOfficeMapLayout("owner", office);
  await repository.saveOfficeMapLayout("owner", false, office, { configVersion: map.configVersion, layout: readRoomLayout(map.config) }); await look();
  await repository.removeOfficeMember("owner", false, office, "member"); await look();
  assert.deepEqual(seen.map((version) => version - seen[0]!), [0, 1, 2, 3]);
});

test("two colleagues claiming the same free desk get one owner and a fresh authoritative list", { skip }, async () => {
  const office = await newOffice(), desks = new DeskRepository();
  const initial = await desks.list("member", office), deskId = initial.desks[0]!.id;
  const people = ["member", "other"];
  const outcomes = await Promise.allSettled(people.map(person => desks.change(person, office, { deskId }, true)));
  assert.equal(outcomes.filter(outcome => outcome.status === "fulfilled").length, 1);
  const losingIndex = outcomes.findIndex(outcome => outcome.status === "rejected");
  const lost = outcomes[losingIndex]!;
  assert.equal(lost.status, "rejected");
  if (lost.status === "rejected") assert.match(String(lost.reason), /already been claimed/);
  const refreshed = await desks.list(people[losingIndex]!, office);
  assert.equal(refreshed.desks.find(desk => desk.id === deskId)!.ownerUsername, people[1 - losingIndex]);
  assert.equal(refreshed.configVersion, initial.configVersion + 1);
  assert.equal(refreshed.desks.some(desk => desk.ownerUsername === people[losingIndex]), false);
});

test("a gift remains personal after absence or an idempotent claim, while immediate release and self reclaim clear its origin", { skip }, async () => {
  const office = await newOffice(), desks = new DeskRepository();
  const initial = await desks.list("member", office), [first, second] = initial.desks;
  assert.ok(first && second);
  const claimed = await desks.change("member", office, { deskId: first.id }, true);
  assert.equal(claimed.desks.find(desk => desk.id === first.id)?.givenVersion, null);
  await desks.change("member", office, { deskId: first.id }, false);
  const assign = async (move = false) => {
    const version = (await desks.list("member", office)).configVersion;
    const transaction = await DeskAssignmentTransaction.open(database!, office, { username: "admin", sessionToken: "desk-origin-admin-token" }, true);
    try {
      const base = { requestId: "00000000-0000-4000-8000-000000000099", expectedConfigVersion: version };
      const changes = await transaction.plan(move
        ? { ...base, action: "move", sourceDeskId: first.id, targetDeskId: second.id, expectedSourceOwnerUsername: "member", expectedTargetOwnerUsername: null }
        : { ...base, action: "assign", deskId: first.id, expectedOwnerUsername: null, ownerUsername: "member" });
      const result = await transaction.apply(changes);
      await transaction.commit();
      return result;
    } catch (error) { await transaction.rollback(); throw error; }
    finally { transaction.release(); }
  };
  const gift = await assign();
  const afterAbsence = await new DeskRepository().list("member", office);
  assert.equal(afterAbsence.desks.find(desk => desk.id === first.id)?.givenVersion, gift.configVersion);
  const idempotent = await desks.change("member", office, { deskId: first.id }, true);
  assert.equal(idempotent.desks.find(desk => desk.id === first.id)?.givenVersion, gift.configVersion);
  assert.equal(idempotent.configVersion, gift.configVersion);
  const other = await desks.list("other", office);
  assert.ok(other.desks.every(desk => !("givenVersion" in desk)), "another member receives no personal provenance");
  await desks.change("member", office, { deskId: first.id }, false);
  const reclaimed = await desks.change("member", office, { deskId: first.id }, true);
  assert.equal(reclaimed.desks.find(desk => desk.id === first.id)?.givenVersion, null, "an old gift cannot describe a later self claim");
  const moved = await assign(true);
  const current = await desks.list("member", office);
  assert.equal(current.desks.find(desk => desk.id === second.id)?.givenVersion, moved.configVersion, "the next external gift survives a nearby self claim");
  assert.equal("givenVersion" in current.desks.find(desk => desk.id === first.id)!, false);
  const exact = await database!.query<{ matches: boolean }>(`SELECT audit.occurred_at = desks.updated_at AS matches FROM app_office_desks desks
    JOIN app_maintainer_audit audit ON audit.target_id = desks.id::text AND audit.action = 'desk.assigned'
    WHERE desks.id = $1 ORDER BY audit.id DESC LIMIT 1`, [second.id]);
  assert.equal(exact.rows[0]?.matches, true, "PostgreSQL now() is identical for ownership and audit writes in one transaction");
});
