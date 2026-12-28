import assert from "node:assert/strict";
import test, { after } from "node:test";
import { generateCampusMap, isTenTeamVillage, ROOM_PROP_CATALOG, teamHouses, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";
import { createTestDatabase, SKIP_WITHOUT_DATABASE } from "../../infra/testDatabase.js";
import { planOfficeSwitch, previewOfficeSwitch, villageStatus } from "../relocation/officePlan.js";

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
test("preview is read-only, preserves legacy claims, and refuses admins and maintainers", { skip }, async () => {
  const f = await fresh(true);
  const preview = await repo.read("owner", f.officeId, false);
  assert.equal(preview.layout.zones.find((zone) => zone.id === "desk-a")!.ownerUsername, "member");
  assert.equal(preview.opposite, null);
  assert.equal(
    (await database!.query("SELECT count(*)::integer AS n FROM app_office_village_states WHERE office_id=$1", [f.officeId])).rows[0].n,
    0,
  );
  assert.equal(
    (await database!.query("SELECT count(*)::integer AS n FROM app_office_desks WHERE office_id=$1", [f.officeId])).rows[0].n,
    0,
  );
  for (const actor of ["member", "admin", "keeper"]) {
    await assert.rejects(repo.read(actor, f.officeId), fails("denied"));
    await assert.rejects(repo.switch(actor, f.officeId, "move", preview.versions, samePlan), fails("denied"));
  }
  const moved = await repo.switch("owner", f.officeId, "move", preview.versions, samePlan);
  assert.equal(moved.layout.zones.find((zone) => zone.id === "desk-a")!.ownerUsername, "member");
});
test("an ordinary 10 by 14 move keeps flags, archive kinds and geometry aligned through restore, expansion and history", { skip }, async () => {
  const { officeId } = await fresh(true);
  const campus = generateCampusMap({ totalPeople: 140, teamCount: 10, peoplePerTeam: 14, seed: 7 }).layout;
  await database!.query("UPDATE app_office_map_layouts SET config=$2::jsonb WHERE office_id=$1", [
    officeId,
    JSON.stringify({ version: 1, layout: campus }),
  ]);
  await database!.query("UPDATE app_office_props SET props=$2::jsonb WHERE office_id=$1", [officeId, JSON.stringify(campus.props)]);
  let current = await repo.read("owner", officeId);
  const movedPreview = previewOfficeSwitch(current, "en");
  assert.equal(movedPreview.action, "move");
  current = await repo.switch("owner", officeId, "move", current.versions, (source) => planOfficeSwitch(source, "en", movedPreview));
  assert.equal(current.state, "village");
  assert.equal(current.tenTeams, false);
  assert.equal(isTenTeamVillage(current.layout), false);
  assert.equal(Object.hasOwn(villageStatus(current), "tenTeams"), false);
  assert.deepEqual(teamHouses(current.layout).map((house) => house.desks.length), Array(10).fill(14));
  const persisted = (
    await database!.query<{ ten_teams: boolean; destination_kind: string }>(
      "SELECT states.ten_teams,archives.source_metadata->>'destinationKind' AS destination_kind FROM app_office_village_states states JOIN app_office_village_archives archives USING(office_id) WHERE states.office_id=$1 ORDER BY archives.transfer_version DESC LIMIT 1",
      [officeId],
    )
  ).rows[0]!;
  assert.deepEqual(persisted, { ten_teams: false, destination_kind: "village" });
  assert.equal(persisted.ten_teams, isTenTeamVillage(current.layout));
  assert.equal(persisted.destination_kind, isTenTeamVillage(current.layout) ? "ten-teams" : "village");
  const movedLayout = current.layout;

  const restoredPreview = previewOfficeSwitch(current, "en");
  assert.equal(restoredPreview.action, "restore");
  current = await repo.switch("owner", officeId, "restore", current.versions, (source) => planOfficeSwitch(source, "en", restoredPreview));
  assert.equal(current.state, "restored");
  assert.equal(current.tenTeams, false);
  assert.equal(villageStatus(current).tenTeams, undefined);
  assert.deepEqual(current.layout.zones, campus.zones);
  assert.equal(current.history![0]!.kind, "village");

  const returnedPreview = previewOfficeSwitch(current, "en");
  assert.equal(returnedPreview.action, "return");
  current = await repo.switch("owner", officeId, "return", current.versions, (source) => planOfficeSwitch(source, "en", returnedPreview));
  assert.deepEqual(current.layout, movedLayout);
  assert.equal(villageStatus(current).tenTeams, undefined);

  const expandedPreview = previewOfficeSwitch(current, "en", { action: "expand" });
  assert.equal(expandedPreview.blocked, undefined);
  current = await repo.switch("owner", officeId, "expand", current.versions, (source) => planOfficeSwitch(source, "en", expandedPreview));
  assert.equal(current.tenTeams, true);
  assert.equal(isTenTeamVillage(current.layout), true);
  assert.equal(villageStatus(current).tenTeams, true);
  const expandedLayout = current.layout;
  const previousVillage = current.history![0]!;
  assert.equal(previousVillage.kind, "village");
  const historySource = await repo.read("owner", officeId, true, previousVillage.id);
  const historyPreview = previewOfficeSwitch(historySource, "en", { action: "history", archiveId: previousVillage.id });
  current = await repo.switch("owner", officeId, "history", current.versions, (source) => planOfficeSwitch(source, "en", historyPreview), previousVillage.id);
  assert.deepEqual(current.layout, movedLayout);
  assert.equal(current.tenTeams, false);
  assert.equal(isTenTeamVillage(current.layout), false);
  assert.equal(villageStatus(current).tenTeams, undefined);

  const savedPreset = current.history![0]!;
  assert.equal(savedPreset.kind, "ten-teams");
  const presetSource = await repo.read("owner", officeId, true, savedPreset.id);
  const presetPreview = previewOfficeSwitch(presetSource, "en", { action: "history", archiveId: savedPreset.id });
  current = await repo.switch("owner", officeId, "history", current.versions, (source) => planOfficeSwitch(source, "en", presetPreview), savedPreset.id);
  assert.deepEqual(current.layout, expandedLayout);
  assert.equal(current.tenTeams, true);
  assert.equal(isTenTeamVillage(current.layout), true);
  assert.equal(villageStatus(current).tenTeams, true);
});
test("paired switches retain raw maps, authors, furniture, shelf and canonical desk IDs beyond revision retention", { skip }, async () => {
  const f = await fresh();
  const initial = await repo.read("owner", f.officeId);
  const desks = (await new DeskRepository().list("owner", f.officeId)).desks;
  const shelved = { ...prop("old-unknown"), asset: "retired-asset", customAuthor: "old-author" } as RoomLayoutProp;
  const moved = await repo.switch("owner", f.officeId, "move", initial.versions, (current) => ({
    layout: {
      ...current.layout,
      props: current.layout.props.map((p) => ({ ...p, x: 5 })),
      zones: current.layout.zones.map((zone) => ({ ...zone, x: zone.x + 1 })),
    },
    shelf: [shelved],
  }));
  assert.equal(moved.state, "village");
  assert.deepEqual(
    [moved.versions.configVersion, moved.versions.desksVersion, moved.versions.propsVersion, moved.versions.transferVersion],
    [5, 7, 4, 1],
  );
  assert.deepEqual(moved.opposite!.rawConfig, f.config);
  assert.deepEqual(moved.opposite!.rawProps, f.rawProps);
  assert.deepEqual((await new DeskRepository().list("owner", f.officeId)).desks, desks);
  const editedRaw = [{ ...prop("furniture", 8), futureField: { author: "member", text: "Village edit" } }, prop("village-work", 12)];
  await database!.query("UPDATE app_office_props SET props=$2::jsonb,config_version=config_version+1 WHERE office_id=$1", [
    f.officeId,
    JSON.stringify(editedRaw),
  ]);
  const current = await repo.read("owner", f.officeId);
  const restored = await repo.switch("owner", f.officeId, "restore", current.versions, (state) => ({
    layout: state.opposite!.layout,
    shelf: state.shelf,
    rawConfig: state.opposite!.rawConfig,
    rawProps: state.opposite!.rawProps,
  }));
  assert.equal(restored.state, "restored");
  assert.deepEqual(restored.rawProps, f.rawProps);
  assert.deepEqual(restored.opposite!.rawProps, editedRaw);
  assert.deepEqual(restored.opposite!.shelf, [shelved]);
  await database!.query("UPDATE app_office_village_archives SET created_at=now()-interval '90 days' WHERE office_id=$1", [f.officeId]);
  const returned = await repo.switch("owner", f.officeId, "return", restored.versions, (state) => ({
    layout: state.opposite!.layout,
    shelf: state.opposite!.shelf,
    rawConfig: state.opposite!.rawConfig,
    rawProps: state.opposite!.rawProps,
  }));
  assert.deepEqual(returned.rawProps, editedRaw);
  assert.equal(returned.layout.props.find((p) => p.id === "village-work")!.x, 12);
  assert.deepEqual(returned.shelf, [shelved]);
  assert.equal(
    (await database!.query("SELECT count(*)::integer AS n FROM app_office_village_archives WHERE office_id=$1", [f.officeId])).rows[0].n,
    3,
  );
});
test("stale map, desks, props, people and bookings refuse confirmation without partial archives", { skip }, async () => {
  const f = await fresh(),
    initial = await repo.read("owner", f.officeId);
  for (const field of ["configVersion", "desksVersion", "propsVersion", "transferVersion", "people", "reservations"] as const) {
    await assert.rejects(
      repo.switch("owner", f.officeId, "move", { ...initial.versions, [field]: initial.versions[field] + 1 }, samePlan),
      fails("stale"),
    );
  }
  await assert.rejects(
    repo.switch("owner", f.officeId, "move", { ...initial.versions, bookedRooms: ["changed"] }, samePlan),
    fails("stale"),
  );
  assert.equal(
    (await database!.query("SELECT count(*)::integer AS n FROM app_office_village_archives WHERE office_id=$1", [f.officeId])).rows[0].n,
    0,
  );
  await database!.query("UPDATE app_office_props SET config_version=config_version+1 WHERE office_id=$1", [f.officeId]);
  await assert.rejects(repo.switch("owner", f.officeId, "move", initial.versions, samePlan), fails("stale"));
});
test("occupied desks and future bookings survive, while a failing plan leaves everything untouched", { skip }, async () => {
  const f = await fresh();
  await database!.query(
    "INSERT INTO app_office_meeting_reservations(office_id,zone_id,zone_name,title,attendee_count,created_by,starts_at,ends_at) VALUES($1,'meeting','Meeting','Keep booking',1,'owner',now()+interval '1 hour',now()+interval '2 hours')",
    [f.officeId],
  );
  const current = await repo.read("owner", f.officeId);
  const bookings = (
    await database!.query("SELECT to_jsonb(r) AS row FROM app_office_meeting_reservations r WHERE office_id=$1", [f.officeId])
  ).rows;
  await assert.rejects(
    repo.switch("owner", f.officeId, "move", current.versions, (s) => ({
      layout: { ...s.layout, zones: s.layout.zones.filter((z) => z.id !== "meeting") },
      shelf: s.shelf,
    })),
    fails("bookings"),
  );
  await assert.rejects(
    repo.switch("owner", f.officeId, "move", current.versions, (s) => ({
      layout: { ...s.layout, zones: s.layout.zones.filter((z) => z.id !== "desk-a") },
      shelf: s.shelf,
    })),
    fails("desks"),
  );
  await assert.rejects(
    repo.switch("owner", f.officeId, "move", current.versions, () => {
      throw Error("planner failed");
    }),
    /planner failed/,
  );
  assert.deepEqual((await repo.read("owner", f.officeId)).versions, current.versions);
  const moved = await repo.switch("owner", f.officeId, "move", current.versions, samePlan);
  assert.deepEqual(moved.versions.bookedRooms, ["meeting"]);
  assert.deepEqual(
    (await database!.query("SELECT to_jsonb(r) AS row FROM app_office_meeting_reservations r WHERE office_id=$1", [f.officeId])).rows,
    bookings,
  );
});
test("one shelf placement is atomic, versioned separately and cannot be repeated", { skip }, async () => {
  const f = await fresh(),
    initial = await repo.read("owner", f.officeId);
  const moved = await repo.switch("owner", f.officeId, "move", initial.versions, (s) => ({
    layout: s.layout,
    shelf: [{ ...prop("shelf"), futureField: "keep" } as RoomLayoutProp],
  }));
  const placed = await repo.placeShelf("owner", f.officeId, moved.versions, () => ({ itemIndex: 0, prop: prop("shelf", 5) }));
  assert.equal(placed.shelf.length, 0);
  assert.equal(placed.versions.configVersion, moved.versions.configVersion);
  assert.equal(placed.versions.desksVersion, moved.versions.desksVersion);
  assert.equal(placed.versions.propsVersion, moved.versions.propsVersion + 1);
  assert.equal((placed.rawProps as Array<Record<string, unknown>>).find((p) => p.id === "shelf")!.futureField, "keep");
  await assert.rejects(
    repo.placeShelf("owner", f.officeId, moved.versions, () => ({ itemIndex: 0, prop: prop("shelf", 5) })),
    fails("stale"),
  );
});
test("concurrent moves serialize and only one confirmation succeeds", { skip }, async () => {
  const f = await fresh(),
    initial = await repo.read("owner", f.officeId);
  const outcomes = await Promise.allSettled([
    repo.switch("owner", f.officeId, "move", initial.versions, samePlan),
    repo.switch("owner", f.officeId, "move", initial.versions, samePlan),
  ]);
  assert.equal(outcomes.filter((result) => result.status === "fulfilled").length, 1);
  const failed = outcomes.find((result) => result.status === "rejected") as PromiseRejectedResult;
  assert.ok(fails("stale")(failed.reason));
  assert.equal((await repo.read("owner", f.officeId)).versions.transferVersion, 1);
});

test("restoration copies raw unsupported props and geometry and projects the current owner onto the same desk UUID", { skip }, async () => {
  const f = await fresh();
  const unknown = { ...prop("unsupported"), asset: "unavailable-legacy-asset", oldAuthor: "someone", future: { keep: true } };
  const rawProps = [...f.rawProps, unknown];
  const rawConfig = {
    ...f.config,
    layout: {
      ...f.config.layout,
      zones: f.config.layout.zones.map((zone) => ({ ...zone, unknownZoneField: { untouched: true } })),
      walls: [{ id: "raw-wall", axis: "horizontal", x: 0, z: 20, length: 4, thickness: 0.25, height: 3, unknownWallField: "keep" }],
      futureSurface: { unparsed: true },
      props: rawProps,
    },
  };
  await database!.query("UPDATE app_office_map_layouts SET config=$2::jsonb WHERE office_id=$1", [f.officeId, JSON.stringify(rawConfig)]);
  await database!.query("UPDATE app_office_props SET props=$2::jsonb WHERE office_id=$1", [f.officeId, JSON.stringify(rawProps)]);
  const initial = await repo.read("owner", f.officeId);
  const originalDesk = (await new DeskRepository().list("member", f.officeId)).desks.find((desk) => desk.zoneId === "desk-a")!;
  await repo.switch("owner", f.officeId, "move", initial.versions, (s) => ({ layout: s.layout, shelf: [unknown] }));
  const desks = new DeskRepository();
  await desks.change("member", f.officeId, { deskId: originalDesk.id }, false);
  await desks.change("admin", f.officeId, { deskId: originalDesk.id }, true);
  const latest = await repo.read("owner", f.officeId);
  const restored = await repo.switch("owner", f.officeId, "restore", latest.versions, (s) => ({
    layout: s.opposite!.layout,
    shelf: s.shelf,
    rawConfig: s.opposite!.rawConfig,
    rawProps: s.opposite!.rawProps,
  }));
  const expected = {
    ...rawConfig,
    layout: {
      ...rawConfig.layout,
      zones: rawConfig.layout.zones.map((zone) => (zone.id === "desk-a" ? { ...zone, ownerUsername: "admin" } : zone)),
    },
  };
  assert.deepEqual(restored.rawConfig, expected);
  assert.deepEqual(restored.rawProps, rawProps);
  const restoredDesk = (await desks.list("owner", f.officeId)).desks.find((desk) => desk.zoneId === "desk-a")!;
  assert.deepEqual([restoredDesk.id, restoredDesk.ownerUsername], [originalDesk.id, "admin"]);
});

test("a new booking after preview refuses the stale switch and past bookings remain untouched", { skip }, async () => {
  const f = await fresh();
  await database!.query(
    "INSERT INTO app_office_meeting_reservations(office_id,zone_id,zone_name,title,attendee_count,created_by,starts_at,ends_at) VALUES($1,'past-room','Old room','Past',1,'owner',now()-interval '2 hours',now()-interval '1 hour')",
    [f.officeId],
  );
  const initial = await repo.read("owner", f.officeId);
  await database!.query(
    "INSERT INTO app_office_meeting_reservations(office_id,zone_id,zone_name,title,attendee_count,created_by,starts_at,ends_at) VALUES($1,'meeting','Meeting','Future',1,'owner',now()+interval '1 hour',now()+interval '2 hours')",
    [f.officeId],
  );
  await assert.rejects(repo.switch("owner", f.officeId, "move", initial.versions, samePlan), fails("stale"));
  const latest = await repo.read("owner", f.officeId);
  assert.deepEqual(latest.versions.bookedRooms, ["meeting"]);
  assert.equal(latest.versions.reservations, 1);
  await repo.switch("owner", f.officeId, "move", latest.versions, samePlan);
  assert.equal(
    (
      await database!.query(
        "SELECT count(*)::integer AS n FROM app_office_meeting_reservations WHERE office_id=$1 AND cancelled_at IS NULL",
        [f.officeId],
      )
    ).rows[0].n,
    2,
  );
});

test("a switch waits for a concurrent furniture edit and refuses its old preview", { skip }, async () => {
  const f = await fresh(),
    initial = await repo.read("owner", f.officeId);
  const editor = await database!.connect();
  try {
    await editor.query("BEGIN");
    await editor.query("SELECT 1 FROM app_office_props WHERE office_id=$1 FOR UPDATE", [f.officeId]);
    const changed = [...f.rawProps, prop("concurrent-work", 15)];
    await editor.query("UPDATE app_office_props SET props=$2::jsonb,config_version=config_version+1 WHERE office_id=$1", [
      f.officeId,
      JSON.stringify(changed),
    ]);
    const switchPromise = repo.switch("owner", f.officeId, "move", initial.versions, samePlan);
    await editor.query("COMMIT");
    await assert.rejects(switchPromise, fails("stale"));
    assert.deepEqual((await repo.read("owner", f.officeId)).rawProps, changed);
  } finally {
    editor.release();
  }
});

test("unclaimed desks deactivate and reactivate with their original UUID", { skip }, async () => {
  const f = await fresh(),
    initial = await repo.read("owner", f.officeId);
  const free = (await new DeskRepository().list("owner", f.officeId)).desks.find((desk) => desk.zoneId === "desk-b")!;
  const moved = await repo.switch("owner", f.officeId, "move", initial.versions, (s) => ({
    layout: { ...s.layout, zones: s.layout.zones.filter((z) => z.id !== "desk-b") },
    shelf: s.shelf,
  }));
  assert.ok(!(await new DeskRepository().list("owner", f.officeId)).desks.some((desk) => desk.zoneId === "desk-b"));
  await repo.switch("owner", f.officeId, "restore", moved.versions, (s) => ({
    layout: s.opposite!.layout,
    shelf: s.shelf,
    rawConfig: s.opposite!.rawConfig,
    rawProps: s.opposite!.rawProps,
  }));
  assert.equal((await new DeskRepository().list("owner", f.officeId)).desks.find((desk) => desk.zoneId === "desk-b")!.id, free.id);
});

test("reading an empty office does not initialize its map, furniture or transfer records", { skip }, async () => {
  const officeId = (
    await database!.query<{ id: string }>("INSERT INTO app_offices(name,owner_username) VALUES('Empty office','owner') RETURNING id")
  ).rows[0]!.id;
  const read = await repo.read("owner", officeId, false);
  assert.deepEqual(read.versions, {
    configVersion: 1,
    desksVersion: 1,
    propsVersion: 1,
    transferVersion: 0,
    people: 1,
    bookedRooms: [],
    reservations: 0,
  });
  for (const table of ["app_office_map_layouts", "app_office_props", "app_office_village_states"]) {
    const result = await database!.query("SELECT count(*)::integer AS n FROM " + table + " WHERE office_id=$1", [officeId]);
    assert.equal(result.rows[0].n, 0);
  }
});

test("shelf refuses unsupported items and ids hidden by canonicalization without losing anything", { skip }, async () => {
  const f = await fresh();
  const invalid = { ...prop("legacy-id"), asset: "retired-asset" };
  await database!.query("UPDATE app_office_props SET props=props || $2::jsonb WHERE office_id=$1", [f.officeId, JSON.stringify([invalid])]);
  const initial = await repo.read("owner", f.officeId);
  const moved = await repo.switch("owner", f.officeId, "move", initial.versions, (s) => ({
    layout: s.layout,
    shelf: [invalid, { ...prop("known"), unknownMetadata: { keep: true } }],
  }));
  await database!.query("UPDATE app_office_props SET props=props || $2::jsonb WHERE office_id=$1", [f.officeId, JSON.stringify([invalid])]);
  const current = await repo.read("owner", f.officeId);
  await assert.rejects(
    repo.placeShelf("owner", f.officeId, current.versions, () => ({ itemIndex: 0, prop: { ...invalid, x: 5 } })),
    fails("invalid"),
  );
  await assert.rejects(
    repo.placeShelf("owner", f.officeId, current.versions, () => ({ itemIndex: 1, prop: prop("legacy-id", 5) })),
    fails("invalid"),
  );
  assert.deepEqual((await repo.read("owner", f.officeId)).shelf, moved.shelf);
  const placed = await repo.placeShelf("owner", f.officeId, current.versions, () => ({ itemIndex: 1, prop: prop("remapped-id", 5) }));
  assert.deepEqual((placed.rawProps as Array<Record<string, unknown>>).find((p) => p.id === "remapped-id")!.unknownMetadata, {
    keep: true,
  });
});

test("preview and confirm read identical raw embedded props when the separate furniture row is absent", { skip }, async () => {
  const officeId = (
    await database!.query<{ id: string }>(
      "INSERT INTO app_offices(name,owner_username) VALUES('Legacy embedded props','owner') RETURNING id",
    )
  ).rows[0]!.id;
  const rawProps = [
    { ...prop("known"), futureField: { keep: true } },
    { ...prop("old-unsupported"), asset: "unsupported-old-asset", author: "former-user" },
  ];
  const config = { version: 1, layout: { ...baseLayout(), props: rawProps } };
  await database!.query("INSERT INTO app_office_map_layouts(office_id,config) VALUES($1,$2::jsonb)", [officeId, JSON.stringify(config)]);
  await database!.query("INSERT INTO app_office_memberships(office_id,username,role) VALUES($1,'member','user')", [officeId]);
  const preview = await repo.read("owner", officeId);
  assert.deepEqual(preview.rawProps, rawProps);
  assert.equal((await database!.query("SELECT count(*)::integer AS n FROM app_office_props WHERE office_id=$1", [officeId])).rows[0].n, 0);
  const moved = await repo.switch("owner", officeId, "move", preview.versions, (current) => {
    assert.deepEqual(current.rawProps, preview.rawProps);
    return { layout: current.layout, shelf: [], rawConfig: current.rawConfig, rawProps: current.rawProps };
  });
  assert.deepEqual(moved.rawProps, rawProps);
  assert.deepEqual(moved.opposite!.rawProps, rawProps);
});

test("required seating is the maximum active booking size per room and treats arbitrary room IDs as data", { skip }, async () => {
  const f = await fresh();
  await database!.query(
    "INSERT INTO app_office_meeting_reservations(office_id,zone_id,zone_name,title,attendee_count,created_by,starts_at,ends_at) VALUES($1,'meeting','Meeting','Soon',3,'owner',now()+interval '1 hour',now()+interval '2 hours'),($1,'meeting','Meeting','Later',7,'owner',now()+interval '3 hours',now()+interval '4 hours'),($1,'__proto__','Other','Other room',2,'owner',now()+interval '1 hour',now()+interval '2 hours'),($1,'meeting','Meeting','Past',10,'owner',now()-interval '2 hours',now()-interval '1 hour')",
    [f.officeId],
  );
  const current = await repo.read("owner", f.officeId);
  assert.equal(current.requiredSeats.meeting, 7);
  assert.equal(current.requiredSeats["__proto__"], 2);
  assert.equal(Object.hasOwn(current.requiredSeats, "__proto__"), true);
  assert.equal(Object.getPrototypeOf(current.requiredSeats), Object.prototype);
  assert.equal(current.bookedCount, 3);
});

test("a booking requested during a switch validates the committed target map after waiting", { skip }, async () => {
  const f = await fresh(),
    initial = await repo.read("owner", f.officeId);
  const { createMeetingReservation } = await import("../meetingReservations.js");
  let entered!: () => void, resume!: () => void;
  const planning = new Promise<void>((resolve) => {
    entered = resolve;
  });
  const release = new Promise<void>((resolve) => {
    resume = resolve;
  });
  const switching = repo.switch("owner", f.officeId, "move", initial.versions, async (source) => {
    entered();
    await release;
    return { layout: { ...source.layout, zones: source.layout.zones.filter((zone) => zone.id !== "meeting") }, shelf: source.shelf };
  });
  await planning;
  const startsAt = Date.now() + 3_600_000;
  const booking = createMeetingReservation("owner", false, f.officeId, {
    zoneId: "meeting",
    title: "Old map booking",
    startsAt: new Date(startsAt).toISOString(),
    endsAt: new Date(startsAt + 1_800_000).toISOString(),
  }).then(
    (value) => ({ value, error: undefined }),
    (error) => ({ value: undefined, error }),
  );
  resume();
  await switching;
  const result = await booking;
  assert.match(String(result.error), /meeting room is no longer available/);
  assert.equal(result.value, undefined);
  assert.equal(
    (await database!.query("SELECT count(*)::integer AS n FROM app_office_meeting_reservations WHERE office_id=$1", [f.officeId])).rows[0]
      .n,
    0,
  );
});

test("history and kept work stay with their layout and stale history cannot replace village furniture", { skip }, async () => {
  const { keepRevision } = await import("../revisionStore.js");
  const { keepUnsavedWork } = await import("../keptWork.js");
  const { listOfficeRevisions, restoreOfficeRevision } = await import("../revisions.js");
  const f = await fresh(),
    initial = await repo.read("owner", f.officeId);
  await keepRevision(database!, { officeId: f.officeId, kind: "props", replacedBy: "owner", always: true });
  const originalAside = await keepUnsavedWork("admin", false, f.officeId, "map", initial.rawConfig);
  const originals = await listOfficeRevisions("admin", false, f.officeId);
  const oldProps = originals.find((item) => item.kind === "props")!;
  const moved = await repo.switch("owner", f.officeId, "move", initial.versions, (s) => ({
    layout: { ...s.layout, props: s.layout.props.map((p) => ({ ...p, x: 6 })) },
    shelf: s.shelf,
  }));
  assert.deepEqual(await listOfficeRevisions("admin", false, f.officeId), []);
  for (const id of [oldProps.id, originalAside.id])
    await assert.rejects(restoreOfficeRevision("admin", false, f.officeId, id), /no longer available/);
  assert.equal((await repo.read("owner", f.officeId)).layout.props[0]!.x, 6);
  await keepRevision(database!, { officeId: f.officeId, kind: "props", replacedBy: "owner", always: true });
  const villageAside = await keepUnsavedWork("admin", false, f.officeId, "props", {
    layoutKind: "village",
    layout: { props: moved.layout.props },
  });
  const villageHistory = await listOfficeRevisions("admin", false, f.officeId);
  assert.ok(villageHistory.some((item) => item.id === villageAside.id));
  const current = await repo.read("owner", f.officeId);
  const restored = await repo.switch("owner", f.officeId, "restore", current.versions, (s) => ({
    layout: s.opposite!.layout,
    shelf: s.shelf,
    rawConfig: s.opposite!.rawConfig,
    rawProps: s.opposite!.rawProps,
  }));
  const visible = await listOfficeRevisions("admin", false, f.officeId);
  assert.ok(visible.some((item) => item.id === originalAside.id));
  assert.ok(visible.some((item) => item.id === oldProps.id));
  assert.ok(!visible.some((item) => item.id === villageAside.id));
  await assert.rejects(restoreOfficeRevision("admin", false, f.officeId, villageAside.id), /no longer available/);
  await repo.switch("owner", f.officeId, "return", restored.versions, (s) => ({
    layout: s.opposite!.layout,
    shelf: s.opposite!.shelf,
    rawConfig: s.opposite!.rawConfig,
    rawProps: s.opposite!.rawProps,
  }));
  assert.ok((await listOfficeRevisions("admin", false, f.officeId)).some((item) => item.id === villageAside.id));
});

test("a props history restore waiting behind a switch rechecks the active layout under the props lock", { skip }, async () => {
  const { keepRevision } = await import("../revisionStore.js");
  const { listOfficeRevisions, restoreOfficeRevision } = await import("../revisions.js");
  const f = await fresh(),
    initial = await repo.read("owner", f.officeId);
  await keepRevision(database!, { officeId: f.officeId, kind: "props", replacedBy: "owner", always: true });
  const old = (await listOfficeRevisions("admin", false, f.officeId)).find((r) => r.kind === "props")!;
  let entered!: () => void, resume!: () => void;
  const planning = new Promise<void>((resolve) => {
    entered = resolve;
  });
  const release = new Promise<void>((resolve) => {
    resume = resolve;
  });
  const switching = repo.switch("owner", f.officeId, "move", initial.versions, async (s) => {
    entered();
    await release;
    return { layout: { ...s.layout, props: s.layout.props.map((p) => ({ ...p, x: 9 })) }, shelf: s.shelf };
  });
  await planning;
  const restoring = restoreOfficeRevision("admin", false, f.officeId, old.id).then(
    (value) => ({ value, error: undefined }),
    (error) => ({ value: undefined, error }),
  );
  resume();
  await switching;
  const result = await restoring;
  assert.match(String(result.error), /no longer available/);
  assert.equal((await repo.read("owner", f.officeId)).layout.props[0]!.x, 9);
});

test("switching after a history read conflicts with normal map and kept-props saves instead of crossing layouts", { skip }, async () => {
  const { keepRevision } = await import("../revisionStore.js");
  const { keepUnsavedWork } = await import("../keptWork.js");
  const { listOfficeRevisions, restoreOfficeRevision } = await import("../revisions.js");
  for (const kind of ["map", "props"] as const) {
    const f = await fresh(),
      initial = await repo.read("owner", f.officeId);
    let revisionId: string;
    if (kind === "map") {
      await keepRevision(database!, { officeId: f.officeId, kind, replacedBy: "owner", always: true });
      revisionId = (await listOfficeRevisions("admin", false, f.officeId)).find((r) => r.kind === kind)!.id;
    } else revisionId = (await keepUnsavedWork("admin", false, f.officeId, kind, { layout: { props: initial.layout.props } })).id;
    let switched = false;
    const store = {
      connect: database!.connect.bind(database),
      query: async (sql: string, params: unknown[]) => {
        const result = await database!.query(sql, params);
        if (!switched && sql.includes("AS active_version")) {
          switched = true;
          await repo.switch("owner", f.officeId, "move", initial.versions, (s) => ({
            layout: {
              ...s.layout,
              zones: s.layout.zones.map((z) => ({ ...z, x: z.x + 2 })),
              props: s.layout.props.map((p) => ({ ...p, x: 8 })),
            },
            shelf: s.shelf,
          }));
        }
        return result;
      },
    } as unknown as import("pg").Pool;
    const { OfficeLayoutChanged } = await import("./editorLayout.js");
    const { OfficeMapVersionConflict, OfficePropsVersionConflict } = await import("../repository.js");
    await assert.rejects(
      restoreOfficeRevision("admin", false, f.officeId, revisionId, store),
      (error) =>
        error instanceof OfficeLayoutChanged || error instanceof OfficeMapVersionConflict || error instanceof OfficePropsVersionConflict,
    );
    assert.equal(switched, true);
    const current = await repo.read("owner", f.officeId);
    assert.equal(current.state, "village");
    assert.equal(current.layout.props[0]!.x, 8);
    assert.equal(current.layout.zones[0]!.x, initial.layout.zones[0]!.x + 2);
  }
});

test("busy village revisions and kept work do not prune the original layout's history", { skip }, async () => {
  const { keepRevision } = await import("../revisionStore.js");
  const { keepUnsavedWork } = await import("../keptWork.js");
  const f = await fresh(),
    initial = await repo.read("owner", f.officeId);
  await keepRevision(database!, { officeId: f.officeId, kind: "props", replacedBy: "owner", always: true });
  await keepUnsavedWork("admin", false, f.officeId, "props", { layout: { props: initial.layout.props } });
  await repo.switch("owner", f.officeId, "move", initial.versions, samePlan);
  const before = (
    await database!.query("SELECT id FROM app_office_revisions WHERE office_id=$1 AND layout_kind='original' ORDER BY id", [f.officeId])
  ).rows;
  for (let index = 0; index < 60; index++)
    await keepRevision(database!, { officeId: f.officeId, kind: "props", replacedBy: "owner", always: true });
  for (let index = 0; index < 21; index++)
    await keepUnsavedWork("admin", false, f.officeId, "props", { layoutKind: "village", layout: { props: initial.layout.props } });
  assert.deepEqual(
    (await database!.query("SELECT id FROM app_office_revisions WHERE office_id=$1 AND layout_kind='original' ORDER BY id", [f.officeId]))
      .rows,
    before,
  );
});

test("permanent archive metadata keeps source versions without duplicating raw geometry and props", { skip }, async () => {
  const f = await fresh(),
    initial = await repo.read("owner", f.officeId);
  await repo.switch("owner", f.officeId, "move", initial.versions, samePlan);
  const metadata = (await database!.query("SELECT source_metadata FROM app_office_village_archives WHERE office_id=$1", [f.officeId]))
    .rows[0].source_metadata;
  assert.equal(Object.hasOwn(metadata.map, "config"), false);
  assert.equal(Object.hasOwn(metadata.props, "props"), false);
  assert.equal(metadata.map.config_version, initial.versions.configVersion);
  assert.equal(metadata.props.config_version, initial.versions.propsVersion);
});

test("a switch after restoring map geometry prevents the late historical desk-owner phase", { skip }, async () => {
  const { keepRevision } = await import("../revisionStore.js");
  const { listOfficeRevisions, restoreOfficeRevision } = await import("../revisions.js");
  const f = await fresh();
  await keepRevision(database!, { officeId: f.officeId, kind: "map", replacedBy: "owner", always: true });
  const old = (await listOfficeRevisions("admin", false, f.officeId)).find((r) => r.kind === "map")!;
  const desk = (await new DeskRepository().list("member", f.officeId)).desks.find((d) => d.zoneId === "desk-a")!;
  await new DeskRepository().change("member", f.officeId, { deskId: desk.id }, false);
  let connects = 0,
    switched = false;
  const store = {
    query: database!.query.bind(database),
    connect: async () => {
      connects++;
      if (connects === 2) {
        const current = await repo.read("owner", f.officeId);
        await repo.switch("owner", f.officeId, "move", current.versions, samePlan);
        switched = true;
      }
      return database!.connect();
    },
  } as unknown as import("pg").Pool;
  await restoreOfficeRevision("admin", false, f.officeId, old.id, store);
  assert.equal(switched, true);
  assert.equal((await repo.read("owner", f.officeId)).state, "village");
  assert.equal((await new DeskRepository().list("owner", f.officeId)).desks.find((d) => d.id === desk.id)!.ownerUsername, null);
});

test("work kept after a switch stays with its declared draft layout and legacy work remains original", { skip }, async () => {
  const { keepUnsavedWork } = await import("../keptWork.js");
  const { listOfficeRevisions, restoreOfficeRevision } = await import("../revisions.js");
  const f = await fresh(),
    initial = await repo.read("owner", f.officeId);
  const moved = await repo.switch("owner", f.officeId, "move", initial.versions, samePlan);
  const explicit = await keepUnsavedWork("admin", false, f.officeId, "map", { layoutKind: "original", layout: initial.layout });
  const legacy = await keepUnsavedWork("admin", false, f.officeId, "map", { layout: initial.layout });
  const village = await keepUnsavedWork("admin", false, f.officeId, "map", { layoutKind: "village", layout: moved.layout });
  const active = await listOfficeRevisions("admin", false, f.officeId);
  assert.ok(active.some((r) => r.id === village.id));
  assert.ok(!active.some((r) => r.id === explicit.id || r.id === legacy.id));
  await assert.rejects(restoreOfficeRevision("admin", false, f.officeId, explicit.id), /no longer available/);
  for (const layoutKind of ["wrong", null, 1])
    await assert.rejects(keepUnsavedWork("admin", false, f.officeId, "map", { layoutKind, layout: initial.layout }), (error) => {
      return error !== null && typeof error === "object" && "status" in error && error.status === 400;
    });
  await restoreOfficeRevision("admin", false, f.officeId, village.id);
  const current = await repo.read("owner", f.officeId);
  await repo.switch("owner", f.officeId, "restore", current.versions, (s) => ({
    layout: s.opposite!.layout,
    shelf: s.shelf,
    rawConfig: s.opposite!.rawConfig,
    rawProps: s.opposite!.rawProps,
  }));
  const original = await listOfficeRevisions("admin", false, f.officeId);
  assert.ok(original.some((r) => r.id === explicit.id));
  assert.ok(original.some((r) => r.id === legacy.id));
});

test("booking undo cannot revive a removed room or exceed its current seats", { skip }, async () => {
  const { restoreMeetingReservation, MeetingReservationCapacityExceeded } = await import("../meetingReservations.js");
  for (const smaller of [false, true]) {
    const f = await fresh(),
      initial = await repo.read("owner", f.officeId);
    const id = String(
      (
        await database!.query<{ id: string }>(
          "INSERT INTO app_office_meeting_reservations(office_id,zone_id,zone_name,title,attendee_count,created_by,starts_at,ends_at,cancelled_at) VALUES($1,'meeting','Meeting','Undo',5,'owner',now()+interval '1 hour',now()+interval '2 hours',now()) RETURNING id",
          [f.officeId],
        )
      ).rows[0]!.id,
    );
    await repo.switch("owner", f.officeId, "move", initial.versions, (s) => ({
      layout: {
        ...s.layout,
        zones: smaller ? s.layout.zones : s.layout.zones.filter((z) => z.id !== "meeting"),
        props: smaller ? [prop("one-seat", 10)] : s.layout.props,
      },
      shelf: s.shelf,
    }));
    await assert.rejects(
      restoreMeetingReservation("owner", false, f.officeId, id),
      smaller ? (error) => error instanceof MeetingReservationCapacityExceeded : /meeting room is no longer available/,
    );
    assert.notEqual(
      (await database!.query("SELECT cancelled_at FROM app_office_meeting_reservations WHERE id=$1", [id])).rows[0].cancelled_at,
      null,
    );
  }
});

test("village entries are limited per office and rolling day, while restoring original always remains possible", { skip }, async () => {
  const { VILLAGE_ENTRY_LIMIT_COUNT } = await import("./storage.js");
  const f = await fresh();
  let current = await repo.read("owner", f.officeId);
  await assert.rejects(
    repo.switch("owner", f.officeId, "move", current.versions, () => {
      throw Error("not confirmed");
    }),
    /not confirmed/,
  );
  assert.equal(
    (await database!.query("SELECT count(*)::integer AS n FROM app_office_village_archives WHERE office_id=$1", [f.officeId])).rows[0].n,
    0,
  );
  for (let index = 0; index < VILLAGE_ENTRY_LIMIT_COUNT; index++) {
    current = await repo.switch("owner", f.officeId, index ? "return" : "move", current.versions, (s) =>
      s.opposite
        ? { layout: s.opposite.layout, shelf: s.shelf, rawConfig: s.opposite.rawConfig, rawProps: s.opposite.rawProps }
        : samePlan(s),
    );
    current = await repo.switch("owner", f.officeId, "restore", current.versions, (s) => ({
      layout: s.opposite!.layout,
      shelf: s.shelf,
      rawConfig: s.opposite!.rawConfig,
      rawProps: s.opposite!.rawProps,
    }));
  }
  assert.equal(current.state, "restored", "the twelfth visit can still be undone");
  await assert.rejects(repo.switch("owner", f.officeId, "return", current.versions, samePlan), fails("switch-limit"));
  assert.deepEqual((await repo.read("owner", f.officeId)).versions, current.versions);
  assert.equal(
    (
      await database!.query("SELECT count(*)::integer AS n FROM app_office_village_archives WHERE office_id=$1 AND kind='original'", [
        f.officeId,
      ])
    ).rows[0].n,
    12,
  );
  await database!.query("UPDATE app_office_village_archives SET created_at=now()-interval '25 hours' WHERE office_id=$1", [f.officeId]);
  const later = await repo.switch("owner", f.officeId, "return", current.versions, samePlan);
  assert.equal(later.state, "village");
});

test("an unrelated desk claim during a history restore keeps both people at their own desk", { skip }, async () => {
  const { keepRevision } = await import("../revisionStore.js");
  const { listOfficeRevisions, restoreOfficeRevision } = await import("../revisions.js");
  const { officeId } = await fresh();
  const desks = new DeskRepository();
  await keepRevision(database!, { officeId, kind: "map", replacedBy: "owner", always: true });
  const old = (await listOfficeRevisions("admin", false, officeId)).find((r) => r.kind === "map")!;
  const before = (await desks.list("member", officeId)).desks;
  const deskA = before.find((d) => d.zoneId === "desk-a")!;
  const deskB = before.find((d) => d.zoneId === "desk-b")!;
  await desks.change("member", officeId, { deskId: deskA.id }, false);
  let connects = 0;
  const store = {
    query: database!.query.bind(database),
    connect: async () => {
      if (++connects === 2) await desks.change("admin", officeId, { deskId: deskB.id }, true);
      return database!.connect();
    },
  } as unknown as import("pg").Pool;
  await restoreOfficeRevision("owner", false, officeId, old.id, store);
  const after = (await desks.list("member", officeId)).desks;
  assert.equal(after.find((d) => d.id === deskB.id)!.ownerUsername, "admin");
  assert.equal(after.find((d) => d.id === deskA.id)!.ownerUsername, "member");
});
