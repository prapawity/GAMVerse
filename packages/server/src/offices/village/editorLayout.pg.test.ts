import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import { readOfficeLayoutKind } from "@gammyverse/shared";
import { createTestDatabase, SKIP_WITHOUT_DATABASE } from "../../infra/testDatabase.js";
import { OfficeLayoutChanged } from "./editorLayout.js";

const skip = SKIP_WITHOUT_DATABASE;
const fixture = skip ? null : await createTestDatabase();
const { database, initializeDatabase, closeDatabase } = await import("../../infra/db.js");
const { OfficeMapVersionConflict, applyOfficePropOps, createOffice, getOfficeMapLayout, getOfficeProps, saveOfficeMapLayout, saveOfficeProps } =
  await import("../repository.js");
const { VillageRepository } = await import("./repository.js");
const { readOfficeMapProjection } = await import("../officeMapProjection.js");
before(async () => {
  if (skip) return;
  await initializeDatabase();
  await database!.query("INSERT INTO app_users(username,password_salt,password_hash) VALUES('owner','x','x'),('member','x','x')");
});
after(async () => {
  await closeDatabase();
  await fixture?.remove();
});

const store = new VillageRepository();
const layout = { version: 1, dimensions: { width: 100, depth: 100 }, walls: [], doors: [], zones: [], props: [] };
const add = (id: string, x = 12) => ({ op: "upsert", prop: { id, asset: "gv-planter-long-lavender-walnut", x, z: 8, rotation: 0 } });
async function fresh() {
  const officeId = (await createOffice("owner", "Drafts")).id;
  await database!.query("INSERT INTO app_office_memberships(office_id,username,role) VALUES($1,'member','user')", [officeId]);
  await saveOfficeMapLayout("owner", false, officeId, { layout, configVersion: 1 });
  return officeId;
}
test("an in-bounds furniture edit and a removal waiting on the map lock cannot cross a switch", { skip }, async () => {
  const id = await fresh();
  const original = await store.read("owner", id);
  let started!: () => void, release!: () => void;
  const locked = new Promise<void>((resolve) => (started = resolve)),
    wait = new Promise<void>((resolve) => (release = resolve));
  const moving = store.switch("owner", id, "move", original.versions, async (current) => {
    started();
    await wait;
    return { layout: current.layout, shelf: [] };
  });
  await locked;
  const drafts = [
    { ops: [add("pre-versioned")] },
    { layoutKind: "original", ops: [add("in-bounds")] },
    { layoutKind: "original", ops: [{ op: "remove", id: "shelved" }] },
  ];
  const outcomes = Promise.allSettled(drafts.map((draft) => applyOfficePropOps("member", id, draft)));
  release();
  const moved = await moving;
  for (const result of await outcomes) {
    assert.equal(result.status, "rejected");
    assert.ok(result.reason instanceof OfficeLayoutChanged);
  }
  const props = await getOfficeProps("member", id);
  assert.equal(readOfficeLayoutKind(props), "village");
  assert.equal(props.configVersion, moved.versions.propsVersion);
  assert.deepEqual(props.props, []);
  const applied = await applyOfficePropOps("member", id, { layoutKind: "village", ops: [add("on-village")] });
  assert.equal(applied.applied, 1);
  await assert.rejects(applyOfficePropOps("member", id, { layoutKind: "elsewhere", ops: [add("bad")] }), /layout type is invalid/);
  assert.deepEqual(
    (await getOfficeProps("member", id)).props.map((item) => item.id),
    ["on-village"],
  );
});

test(
  "HTTP and realtime use the same marker. Full saves need the source layout even with a matching current version",
  { skip },
  async () => {
    const id = await fresh();
    const current = async () => store.read("owner", id);
    const original = await current();
    const check = async (kind: string) => {
      const response = await getOfficeMapLayout("member", id);
      assert.deepEqual(response, await readOfficeMapProjection(database, id));
      assert.equal(readOfficeLayoutKind(response.config), kind);
      assert.equal(readOfficeLayoutKind(await getOfficeProps("owner", id)), kind);
    };
    await check("original");
    const moved = await store.switch("owner", id, "move", original.versions, (source) => ({ layout: source.layout, shelf: [] }));
    await check("village");
    const version = moved.versions;
    await assert.rejects(saveOfficeMapLayout("owner", false, id, { configVersion: version.configVersion, layout }), OfficeLayoutChanged);
    await assert.rejects(saveOfficeProps("owner", id, { configVersion: version.propsVersion, props: [] }), OfficeLayoutChanged);
    await assert.rejects(
      saveOfficeMapLayout("owner", false, id, { layoutKind: "future", configVersion: version.configVersion, layout }),
      /layout type is invalid/,
    );
    assert.deepEqual((await current()).versions, version);
    const edited = await saveOfficeMapLayout("owner", false, id, { layoutKind: "village", configVersion: version.configVersion, layout });
    assert.equal(readOfficeLayoutKind(edited.config), "village");
    await assert.rejects(
      saveOfficeMapLayout("owner", false, id, { layoutKind: "village", configVersion: version.configVersion, layout }),
      error => error instanceof OfficeMapVersionConflict && readOfficeLayoutKind(error.latest.config) === "village",
      "a second save from the same version must let the village editor offer to join the two drafts",
    );
    const furniture = await saveOfficeProps("owner", id, {
      layoutKind: "village",
      configVersion: version.propsVersion,
      props: [add("pot").prop],
    });
    assert.equal(readOfficeLayoutKind(furniture), "village");
    const saved = await current();
    await store.switch("owner", id, "restore", saved.versions, (source) => source.opposite!);
    await check("original");
    await assert.rejects(applyOfficePropOps("member", id, { layoutKind: "village", ops: [add("leak")] }), OfficeLayoutChanged);
    assert.equal((await applyOfficePropOps("member", id, { ops: [add("older-client")] })).applied, 1);
  },
);

test("upgraded village drafts and revisions remain separate from older village work in both directions", { skip }, async () => {
  const id = await fresh();
  let current = await store.read("owner", id);
  current = await store.switch("owner", id, "move", current.versions, source => ({ layout: source.layout, shelf: [] }));
  await applyOfficePropOps("member", id, { layoutKind: "village", ops: [add("older-village-work")] });
  current = await store.read("owner", id);
  current = await store.switch("owner", id, "expand", current.versions, source => ({ layout: source.layout, shelf: source.shelf }));
  const upgraded = current;
  assert.equal(readOfficeLayoutKind((await getOfficeMapLayout("member", id)).config), "ten-teams");
  assert.equal(readOfficeLayoutKind(await getOfficeProps("member", id)), "ten-teams");
  for (const layoutKind of ["original", "village"] as const) {
    await assert.rejects(applyOfficePropOps("member", id, { layoutKind, ops: [add("wrong-" + layoutKind)] }), OfficeLayoutChanged);
    await assert.rejects(saveOfficeMapLayout("owner", false, id, { layoutKind, configVersion: upgraded.versions.configVersion, layout }), OfficeLayoutChanged);
    await assert.rejects(saveOfficeProps("member", id, { layoutKind, configVersion: upgraded.versions.propsVersion, props: [] }), OfficeLayoutChanged);
  }
  await applyOfficePropOps("member", id, { layoutKind: "ten-teams", ops: [add("upgraded-work", 20)] });
  current = await store.read("owner", id);
  const edited = await saveOfficeMapLayout("owner", false, id, { layoutKind: "ten-teams", configVersion: current.versions.configVersion, layout: current.layout });
  assert.equal(readOfficeLayoutKind(edited.config), "ten-teams");
  current = await store.read("owner", id);
  const previous = current.history![0]!.id;
  current = await store.switch("owner", id, "history", current.versions, source => source.opposite!, previous);
  assert.equal(readOfficeLayoutKind((await getOfficeMapLayout("member", id)).config), "village");
  await assert.rejects(applyOfficePropOps("member", id, { layoutKind: "ten-teams", ops: [add("stale-upgrade")] }), OfficeLayoutChanged);
  const revisionKinds = (await database!.query("SELECT DISTINCT layout_kind FROM app_office_revisions WHERE office_id=$1", [id])).rows.map(row => row.layout_kind).sort();
  assert.deepEqual(revisionKinds, ["ten-teams", "village"]);
});
