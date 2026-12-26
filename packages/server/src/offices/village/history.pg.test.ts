import assert from "node:assert/strict";
import test, { after } from "node:test";
import { generateVillage, ROOM_PROP_CATALOG, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";
import { createTestDatabase, SKIP_WITHOUT_DATABASE } from "../../infra/testDatabase.js";

const skip = SKIP_WITHOUT_DATABASE;
const testDatabase = skip ? null : await createTestDatabase();
const { database, initializeDatabase, closeDatabase } = await import("../../infra/db.js");
const { VillageRepository, VillageProblem } = await import("./repository.js");
const { DeskRepository } = await import("../deskRepository.js");
after(async () => {
  await closeDatabase();
  await testDatabase?.remove();
});
const repo = new VillageRepository();
const asset = ROOM_PROP_CATALOG.find((prop) => prop.interaction === "sit")!.asset;
const prop = (id: string, x = 0): RoomLayoutProp => ({ id, asset, x, z: 0, width: 1, depth: 1, rotation: 0, collision: false });
const baseLayout = (): RoomLayout => ({
  version: 1,
  dimensions: { width: 60, depth: 60 },
  props: [prop("furniture")],
  zones: [
    { id: "desk-a", kind: "private", name: "Desk", x: -10, z: 0, width: 4, depth: 4, color: "#ffffff", ownerUsername: "member" },
    { id: "desk-b", kind: "private", name: "Free desk", x: -10, z: 10, width: 4, depth: 4, color: "#ffffff" },
    { id: "meeting", kind: "meeting", name: "Meeting", x: 10, z: 0, width: 6, depth: 6, color: "#ffffff" },
  ],
  walls: [],
  doors: [],
});
async function fresh(legacy = false) {
  const officeId = (
    await database!.query<{ id: string }>("INSERT INTO app_offices(name,owner_username) VALUES('Village tests','owner') RETURNING id")
  ).rows[0]!.id;
  const rawProps = [{ ...prop("furniture"), futureField: { author: "member", text: "Keep me" } }];
  const config = { version: 1, authoredBy: "original-author", futureMap: { keep: true }, layout: { ...baseLayout(), props: rawProps } };
  await database!.query("INSERT INTO app_office_map_layouts(office_id,config_version,desks_version,config) VALUES($1,4,2,$2::jsonb)", [
    officeId,
    JSON.stringify(config),
  ]);
  await database!.query("INSERT INTO app_office_props(office_id,config_version,props) VALUES($1,3,$2::jsonb)", [
    officeId,
    JSON.stringify(rawProps),
  ]);
  await database!.query("INSERT INTO app_office_memberships(office_id,username,role) VALUES($1,'member','user'),($1,'admin','admin')", [
    officeId,
  ]);
  if (!legacy)
    await database!.query(
      "INSERT INTO app_office_desks(office_id,zone_id,owner_username) VALUES($1,'desk-a','member'),($1,'desk-b',NULL)",
      [officeId],
    );
  return { officeId, config, rawProps };
}
const samePlan = (state: { layout: RoomLayout; shelf: RoomLayoutProp[] }) => ({ layout: state.layout, shelf: state.shelf });
const fails = (code: string) => (error: unknown) => error instanceof VillageProblem && error.code === code;
test("setup", { skip }, async () => {
  await initializeDatabase();
  await database!.query(
    "INSERT INTO app_users(username,password_salt,password_hash,is_maintainer) VALUES('owner','x','x',false),('member','x','x',false),('admin','x','x',false),('keeper','x','x',true)",
  );
});
test("same-kind expansion retains the previous village edit and immutable earlier layouts", { skip }, async () => {
  const f = await fresh();
  let current = await repo.read("owner", f.officeId);
  current = await repo.switch("owner", f.officeId, "move", current.versions, samePlan);
  await database!.query(
    "UPDATE app_office_map_layouts SET config=jsonb_set(config,'{villageEdit}', 'true'),config_version=config_version+1 WHERE office_id=$1",
    [f.officeId],
  );
  current = await repo.read("owner", f.officeId);
  const before = current.rawConfig;
  const desks = (await new DeskRepository().list("owner", f.officeId)).desks;
  current = await repo.switch("owner", f.officeId, "expand", current.versions, samePlan);
  assert.equal(current.tenTeams, true);
  assert.deepEqual((await new DeskRepository().list("owner", f.officeId)).desks, desks);
  assert.equal(current.history!.length, 2);
  const immediate = current.history![0];
  assert.equal(immediate.kind, "village");
  current = await repo.switch("owner", f.officeId, "history", current.versions, (s) => s.opposite!, immediate.id);
  assert.equal(current.tenTeams, false);
  assert.deepEqual(current.rawConfig, before);
  assert.equal(current.history![0].kind, "ten-teams");
  const older = current.history!.at(-1)!;
  current = await repo.switch("owner", f.officeId, "history", current.versions, (s) => s.opposite!, older.id);
  assert.equal(current.state, "restored");
  assert.equal((current.rawConfig as { futureMap: { keep: boolean } }).futureMap.keep, true);
  assert.equal(current.history!.length, 4);
});

test("original, restored and native offices can expand while retaining their source marker and raw work", { skip }, async () => {
  for (const state of ["original", "restored", "native"] as const) {
    const f = await fresh();
    let current = await repo.read("owner", f.officeId);
    if (state === "restored") {
      current = await repo.switch("owner", f.officeId, "move", current.versions, samePlan);
      current = await repo.switch("owner", f.officeId, "restore", current.versions, (s) => s.opposite!);
    }
    if (state === "native") {
      const native = generateVillage({ teamCount: 2, peoplePerTeam: 1, seed: 3 }).layout;
      const privateZones = native.zones.filter((zone) => zone.kind === "private");
      privateZones[0]!.ownerUsername = "member";
      await database!.query("UPDATE app_office_desks SET zone_id=CASE zone_id WHEN 'desk-a' THEN $2 ELSE $3 END WHERE office_id=$1", [
        f.officeId,
        privateZones[0]!.id,
        privateZones[1]!.id,
      ]);
      await database!.query("UPDATE app_office_map_layouts SET config=$2::jsonb,config_version=config_version+1 WHERE office_id=$1", [
        f.officeId,
        JSON.stringify({ version: 1, layout: native }),
      ]);
      await database!.query("UPDATE app_office_props SET props=$2::jsonb,config_version=config_version+1 WHERE office_id=$1", [
        f.officeId,
        JSON.stringify(native.props),
      ]);
      current = await repo.read("owner", f.officeId);
    }
    const rawBefore = current.rawConfig;
    current = await repo.switch("owner", f.officeId, "expand", current.versions, samePlan);
    assert.equal(current.tenTeams, true);
    const immediate = current.history![0]!;
    assert.equal(immediate.kind, state === "native" ? "village" : "original");
    if (state === "native") {
      const archived = await repo.read("owner", f.officeId, true, immediate.id);
      assert.equal(archived.opposite!.kind, "original");
      assert.equal(archived.opposite!.tenTeams, false);
    }
    current = await repo.switch("owner", f.officeId, "history", current.versions, (s) => s.opposite!, immediate.id);
    assert.equal(current.state, "restored");
    assert.equal(current.tenTeams, false);
    assert.deepEqual(current.rawConfig, rawBefore);
    assert.equal(current.history![0]!.kind, "ten-teams");
  }
});

test("history selection is owner-only, belongs to this office, and never changes anything on denial", { skip }, async () => {
  const f = await fresh(),
    other = await fresh();
  const initial = await repo.read("owner", f.officeId);
  const expanded = await repo.switch("owner", f.officeId, "expand", initial.versions, samePlan);
  const archiveId = expanded.history![0]!.id;
  for (const actor of ["member", "admin", "keeper"]) {
    await assert.rejects(repo.read(actor, f.officeId, true, archiveId), fails("denied"));
    await assert.rejects(repo.switch(actor, f.officeId, "expand", expanded.versions, samePlan), fails("denied"));
    await assert.rejects(
      repo.switch(actor, f.officeId, "history", expanded.versions, (s) => s.opposite!, archiveId),
      fails("denied"),
    );
  }
  await assert.rejects(repo.read("owner", other.officeId, true, archiveId), fails("stale"));
  const otherInitial = await repo.read("owner", other.officeId);
  await assert.rejects(
    repo.switch("owner", other.officeId, "history", otherInitial.versions, (s) => s.opposite!, archiveId),
    fails("stale"),
  );
  await assert.rejects(repo.switch("owner", f.officeId, "history", expanded.versions, samePlan), fails("invalid"));
  await assert.rejects(repo.switch("owner", f.officeId, "expand", expanded.versions, samePlan, archiveId), fails("invalid"));
  for (const id of ["0", "does-not-exist", "99999999999999999999999999999"]) {
    await assert.rejects(repo.read("owner", f.officeId, true, id), fails("stale"));
  }
  assert.deepEqual((await repo.read("owner", f.officeId)).versions, expanded.versions);
  assert.equal((await repo.read("owner", f.officeId)).history!.length, 1);
  assert.equal((await repo.read("owner", other.officeId)).history!.length, 0);
});

test("a stale map, prop, desk, member or booking version cannot expand or recover an archive", { skip }, async () => {
  const f = await fresh();
  const initial = await repo.read("owner", f.officeId);
  const current = await repo.switch("owner", f.officeId, "expand", initial.versions, samePlan);
  const archiveId = current.history![0]!.id;
  for (const field of ["configVersion", "propsVersion", "desksVersion", "transferVersion", "people", "reservations"] as const) {
    const expected = { ...current.versions, [field]: current.versions[field] + 1 };
    await assert.rejects(repo.switch("owner", f.officeId, "expand", expected, samePlan), fails("stale"));
    await assert.rejects(
      repo.switch("owner", f.officeId, "history", expected, (s) => s.opposite!, archiveId),
      fails("stale"),
    );
  }
  await assert.rejects(
    repo.switch("owner", f.officeId, "history", { ...current.versions, bookedRooms: ["new-meeting"] }, (s) => s.opposite!, archiveId),
    fails("stale"),
  );
  assert.deepEqual((await repo.read("owner", f.officeId)).versions, current.versions);
  assert.equal((await repo.read("owner", f.officeId)).history!.length, 1);
});

test(
  "history keeps shelf, unknown raw fields, desk ownership changes and bookings without resurrecting archived owners",
  { skip },
  async () => {
    const f = await fresh();
    const initial = await repo.read("owner", f.officeId);
    const original = (await new DeskRepository().list("owner", f.officeId)).desks.find((d) => d.zoneId === "desk-a")!;
    const shelf = { ...prop("unknown-object"), asset: "a-retired-pack", futureAuthor: "member" } as RoomLayoutProp;
    let current = await repo.switch("owner", f.officeId, "expand", initial.versions, (s) => ({ layout: s.layout, shelf: [shelf] }));
    await new DeskRepository().change("member", f.officeId, { deskId: original.id }, false);
    await new DeskRepository().change("admin", f.officeId, { deskId: original.id }, true);
    await database!.query(
      "INSERT INTO app_office_meeting_reservations(office_id,zone_id,zone_name,title,attendee_count,created_by,starts_at,ends_at) VALUES($1,'meeting','Meeting','Keep booking',1,'owner',now()+interval '1 hour',now()+interval '2 hours')",
      [f.officeId],
    );
    current = await repo.read("owner", f.officeId);
    const bookings = (
      await database!.query("SELECT to_jsonb(r) AS row FROM app_office_meeting_reservations r WHERE office_id=$1", [f.officeId])
    ).rows;
    current = await repo.switch("owner", f.officeId, "history", current.versions, (s) => s.opposite!, current.history![0]!.id);
    assert.equal(current.layout.zones.find((z) => z.id === "desk-a")!.ownerUsername, "admin");
    assert.equal((await new DeskRepository().list("owner", f.officeId)).desks.find((d) => d.zoneId === "desk-a")!.id, original.id);
    assert.deepEqual(
      (await database!.query("SELECT to_jsonb(r) AS row FROM app_office_meeting_reservations r WHERE office_id=$1", [f.officeId])).rows,
      bookings,
    );
    const expandedArchive = current.history![0]!.id;
    const archive = await repo.read("owner", f.officeId, true, expandedArchive);
    assert.deepEqual(archive.opposite!.shelf, [shelf]);
    current = await repo.switch("owner", f.officeId, "history", current.versions, (s) => s.opposite!, expandedArchive);
    assert.deepEqual(current.shelf, [shelf]);
    assert.equal(current.tenTeams, true);
    assert.equal((current.rawProps as { futureField: { text: string } }[])[0]!.futureField.text, "Keep me");
  },
);

test(
  "same-kind expansion and archive redo are capped, while one immediate expansion undo and original recovery stay available",
  { skip },
  async () => {
    const { VILLAGE_ENTRY_LIMIT_COUNT } = await import("./storage.js");
    const f = await fresh();
    let current = await repo.read("owner", f.officeId);
    for (let i = 0; i < VILLAGE_ENTRY_LIMIT_COUNT; i++)
      current = await repo.switch("owner", f.officeId, "expand", current.versions, samePlan);
    await assert.rejects(repo.switch("owner", f.officeId, "expand", current.versions, samePlan), fails("switch-limit"));
    const latest = current.history![0]!.id;
    current = await repo.switch("owner", f.officeId, "history", current.versions, (s) => s.opposite!, latest);
    assert.equal(current.tenTeams, true, "immediate undo may restore an earlier upgraded village");
    const redo = current.history![0]!.id;
    await assert.rejects(
      repo.switch("owner", f.officeId, "history", current.versions, (s) => s.opposite!, redo),
      fails("switch-limit"),
    );
    const original = current.history!.find((a) => a.kind === "original")!.id;
    current = await repo.switch("owner", f.officeId, "history", current.versions, (s) => s.opposite!, original);
    assert.equal(current.state, "restored");
    assert.equal(current.tenTeams, false);
    await assert.rejects(
      repo.switch("owner", f.officeId, "return", current.versions, (s) => s.opposite!),
      fails("switch-limit"),
    );
  },
);

test("failed expansion or history planning does not append history or advance any version", { skip }, async () => {
  const f = await fresh();
  const first = await repo.read("owner", f.officeId);
  const expanded = await repo.switch("owner", f.officeId, "expand", first.versions, samePlan);
  for (const action of ["expand", "history"] as const) {
    await assert.rejects(
      repo.switch(
        "owner",
        f.officeId,
        action,
        expanded.versions,
        () => {
          throw new Error("planning refused");
        },
        action === "history" ? expanded.history![0]!.id : undefined,
      ),
      /planning refused/,
    );
    const after = await repo.read("owner", f.officeId);
    assert.deepEqual(after.versions, expanded.versions);
    assert.deepEqual(after.history, expanded.history);
  }
});

test("concurrent expansion and archive recovery serialize so only one preview can confirm", { skip }, async () => {
  const f = await fresh();
  const initial = await repo.read("owner", f.officeId);
  const current = await repo.switch("owner", f.officeId, "expand", initial.versions, samePlan);
  const outcomes = await Promise.allSettled([
    repo.switch("owner", f.officeId, "expand", current.versions, samePlan),
    repo.switch("owner", f.officeId, "history", current.versions, (s) => s.opposite!, current.history![0]!.id),
  ]);
  assert.equal(outcomes.filter((outcome) => outcome.status === "fulfilled").length, 1);
  const rejected = outcomes.find((outcome) => outcome.status === "rejected");
  assert.ok(rejected && rejected.status === "rejected" && fails("stale")(rejected.reason));
  const after = await repo.read("owner", f.officeId);
  assert.equal(after.history!.length, 2);
  assert.equal(after.versions.transferVersion, current.versions.transferVersion + 1);
});

test("repeated original-layout recovery is capped and counts toward later village entries", { skip }, async () => {
  const { VILLAGE_ENTRY_LIMIT_COUNT } = await import("./storage.js");
  const f = await fresh();
  let current = await repo.read("owner", f.officeId);
  current = await repo.switch("owner", f.officeId, "move", current.versions, samePlan);
  const originalId = current.history![0]!.id;
  current = await repo.switch("owner", f.officeId, "restore", current.versions, (s) => s.opposite!);
  for (let i = 1; i < VILLAGE_ENTRY_LIMIT_COUNT; i++) {
    current = await repo.switch("owner", f.officeId, "history", current.versions, (s) => s.opposite!, originalId);
  }
  const before = await repo.read("owner", f.officeId);
  await assert.rejects(
    repo.switch("owner", f.officeId, "history", current.versions, (s) => s.opposite!, originalId),
    fails("switch-limit"),
  );
  await assert.rejects(repo.switch("owner", f.officeId, "expand", current.versions, samePlan), fails("switch-limit"));
  assert.deepEqual((await repo.read("owner", f.officeId)).versions, before.versions);
  assert.deepEqual((await repo.read("owner", f.officeId)).history, before.history);
});

test("a native ten-team village keeps original draft keys in its first archive and after recovery", { skip }, async () => {
  const { TEN_TEAM_VILLAGE_VARIANT, readOfficeLayoutKind } = await import("@gammyverse/shared");
  const { readOfficeMapProjection } = await import("../officeMapProjection.js");
  const f = await fresh();
  const native = generateVillage({ teamCount: 10, peoplePerTeam: 14, variant: TEN_TEAM_VILLAGE_VARIANT, seed: 5 }).layout;
  const privateZones = native.zones.filter((zone) => zone.kind === "private");
  privateZones[0]!.ownerUsername = "member";
  await database!.query("UPDATE app_office_desks SET zone_id=CASE zone_id WHEN 'desk-a' THEN $2 ELSE $3 END WHERE office_id=$1", [
    f.officeId,
    privateZones[0]!.id,
    privateZones[1]!.id,
  ]);
  await database!.query("UPDATE app_office_map_layouts SET config=$2::jsonb,config_version=config_version+1 WHERE office_id=$1", [
    f.officeId,
    JSON.stringify({ version: 1, layout: native }),
  ]);
  await database!.query("UPDATE app_office_props SET props=$2::jsonb,config_version=config_version+1 WHERE office_id=$1", [
    f.officeId,
    JSON.stringify(native.props),
  ]);
  let current = await repo.read("owner", f.officeId);
  assert.equal(current.tenTeams, false, "native layouts own the original draft namespace");
  assert.equal(readOfficeLayoutKind((await readOfficeMapProjection(database, f.officeId)).config), "original");
  current = await repo.switch("owner", f.officeId, "expand", current.versions, samePlan);
  assert.equal(current.history![0]!.kind, "ten-teams", "native geometry gets its own display name");
  assert.equal(readOfficeLayoutKind((await readOfficeMapProjection(database, f.officeId)).config), "ten-teams");
  const archived = await repo.read("owner", f.officeId, true, current.history![0]!.id);
  assert.equal(archived.opposite!.kind, "original");
  assert.equal(archived.opposite!.tenTeams, false);
  const stored = (
    await database!.query(
      "SELECT kind,ten_teams,source_metadata->>'displayKind' AS display_kind FROM app_office_village_archives WHERE office_id=$1 AND id=$2",
      [f.officeId, current.history![0]!.id],
    )
  ).rows[0];
  assert.deepEqual(stored, { kind: "original", ten_teams: false, display_kind: "ten-teams" });
  assert.equal(archived.opposite!.layout.zones.filter((z) => z.kind === "private").length, 140);
  current = await repo.switch("owner", f.officeId, "history", current.versions, (s) => s.opposite!, current.history![0]!.id);
  assert.equal(current.tenTeams, false);
  assert.equal(readOfficeLayoutKind((await readOfficeMapProjection(database, f.officeId)).config), "original");
  assert.equal(current.layout.zones.find((z) => z.id === privateZones[0]!.id)!.ownerUsername, "member");
});

test("older archive history falls back to its stored scope without loading raw layout payloads", { skip }, async () => {
  const f = await fresh();
  const cases = [
    { kind: "original", tenTeams: false, displayKind: null, expected: "original" },
    { kind: "village", tenTeams: false, displayKind: null, expected: "village" },
    { kind: "village", tenTeams: true, displayKind: null, expected: "ten-teams" },
    { kind: "original", tenTeams: false, displayKind: "future-unknown", expected: "original" },
  ];
  const ids: string[] = [];
  for (const [index, row] of cases.entries()) {
    const sourceMetadata = row.displayKind === null ? {} : { displayKind: row.displayKind };
    const inserted = await database!.query(
      "INSERT INTO app_office_village_archives(office_id,kind,ten_teams,transfer_version,raw_config,raw_props,shelf,desks,source_metadata,created_by) VALUES($1,$2,$3,$4,$5,'[]','[]','[]',$6,'owner') RETURNING id::text",
      [f.officeId, row.kind, row.tenTeams, index, JSON.stringify({ futureUnsupportedArchive: true }), JSON.stringify(sourceMetadata)],
    );
    ids.push(inserted.rows[0].id);
  }
  const history = (await repo.read("owner", f.officeId, false)).history!;
  assert.equal(history.length, cases.length);
  for (const [index, row] of cases.entries()) assert.equal(history.find((entry) => entry.id === ids[index])!.kind, row.expected);
});
