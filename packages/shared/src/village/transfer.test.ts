import assert from "node:assert/strict";
import test from "node:test";
import {
  isVillagePlacement,
  readOfficeLayoutKind,
  readVillageTarget,
  isVillageSwitch,
  isVillageVersions,
  VILLAGE_SHELF_NAME,
  type VillageSwitch,
} from "./transfer.js";

const request: VillageSwitch = {
  action: "move",
  language: "th",
  versions: {
    configVersion: 2,
    desksVersion: 3,
    propsVersion: 1,
    transferVersion: 0,
    people: 12,
    bookedRooms: ["meeting-a", "meeting-b"],
    reservations: 3,
  },
};

test("owners confirm a versioned preview without supplying map data, coordinates or an owner identity", () => {
  for (const action of ["move", "restore", "return"]) assert.ok(isVillageSwitch({ ...request, action }));
  for (const field of [
    { layout: {} },
    { role: "owner" },
    { language: "fr" },
    { action: "undo" },
    { versions: {} },
    { ownerUsername: "a" },
  ]) {
    assert.equal(isVillageSwitch({ ...request, ...field }), false);
  }
  const take = { versions: request.versions, propId: "old-id-without-prefix" };
  assert.equal(VILLAGE_SHELF_NAME, "ของจากออฟฟิศเดิม");
  assert.ok(isVillagePlacement(take));
  for (const field of [
    { x: 0 },
    { asset: "desk" },
    { propId: "" },
    { propId: "a".repeat(129) },
    { propId: 2 },
    { position: { x: 0, z: 0 } },
  ]) {
    assert.equal(isVillagePlacement({ ...take, ...field }), false);
  }
});

test("the version check includes desk, furniture, member and booking inputs in canonical order", () => {
  assert.ok(isVillageVersions(request.versions));
  for (const change of [
    { configVersion: 0 },
    { propsVersion: 0 },
    { desksVersion: 1.2 },
    { transferVersion: -1 },
    { people: 0 },
    { reservations: -1 },
    { reservations: 1 },
    { bookedRooms: ["b", "a"] },
    { bookedRooms: ["a", "a"] },
    { bookedRooms: ["a", 4] },
    { bookedRooms: null },
    { reservations: Number.MAX_SAFE_INTEGER + 1 },
  ])
    assert.equal(isVillageVersions({ ...request.versions, ...change }), false);
});

test("editor requests default only legacy drafts to the original and reject unknown layout kinds", () => {
  assert.equal(readOfficeLayoutKind({}), "original");
  for (const layoutKind of ["original", "village"]) assert.equal(readOfficeLayoutKind({ layoutKind }), layoutKind);
  for (const layoutKind of [undefined, null, "restored", "native", true, ["village"], {}]) {
    assert.equal(readOfficeLayoutKind({ layoutKind }), null);
  }
  assert.equal(readOfficeLayoutKind(null), null);
});

test("a ten-team transfer binds the exact reviewed action and rejects another archive or a supplied map", () => {
  const previewKey = "b".repeat(64);
  const expand = { ...request, action: "expand", previewKey };
  const saved = { ...expand, action: "history", archiveId: "9223372036854775807" };
  assert.ok(isVillageSwitch(expand));
  assert.ok(isVillageSwitch(saved));
  assert.equal(readOfficeLayoutKind({ layoutKind: "ten-teams" }), "ten-teams");
  for (const invalid of [0, "0", "-1", "01", " 2", "1.5", "9223372036854775808", ["5"], {}, undefined]) {
    assert.equal(isVillageSwitch({ ...saved, archiveId: invalid }), false);
    assert.equal(readVillageTarget({ action: "history", archiveId: invalid }), null);
  }
  for (const extras of [{ archiveId: "1" }, { layout: {} }, { previewKey: "" }, { previewKey: " " }, { action: "history" }]) {
    assert.equal(isVillageSwitch({ ...expand, ...extras }), false);
  }
  assert.equal(isVillageSwitch({ ...request, action: "expand" }), false);
  assert.equal(readVillageTarget({ language: "th" }), undefined);
  assert.deepEqual(readVillageTarget({ action: "expand", language: "en" }), { action: "expand" });
  assert.deepEqual(readVillageTarget({ action: "history", archiveId: "9" }), { action: "history", archiveId: "9" });
  for (const query of [null, [], { action: "native" }, { action: ["expand"] }, { archiveId: "3" }, { action: "expand", map: {} }])
    assert.equal(readVillageTarget(query), null);
});
