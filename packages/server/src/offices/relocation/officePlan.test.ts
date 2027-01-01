import assert from "node:assert/strict";
import test from "node:test";
import {
  createCampusOfficeDraft,
  generateVillage,
  readRoomLayout,
  roomPropPlacementSupport,
  spawnProblem,
  type RoomLayout,
  type RoomLayoutProp,
} from "@gammyverse/shared";
import { VillageProblem, type VillageSnapshot } from "../village/types.js";
import { planOfficeSwitch, previewOfficeSwitch, villageStatus } from "./officePlan.js";
import { placeFromShelf, shelfPlacementId } from "./placement.js";

const note = { kind: "note" as const, title: "บัญชี", text: "First day" };
const prop = (id: string, asset = "gv-planter-long-lavender-walnut"): RoomLayoutProp => ({
  id,
  asset,
  x: 8,
  z: 8,
  rotation: 0,
  width: 2,
  depth: 0.5,
  collision: true,
});
function office(rawProps: unknown[] = []): VillageSnapshot {
  const rawConfig = {
    version: 1,
    layout: {
      version: 1,
      walls: [],
      doors: [],
      props: rawProps,
      zones: [
        { id: "desk-a", kind: "private", name: "Blue", x: 8, z: 8, width: 5, depth: 5, ownerUsername: "lee", color: "#3377cc" },
        { id: "whale", kind: "meeting", name: "Whale", x: -8, z: 8, width: 8, depth: 8, color: "#77cc88" },
      ],
    },
  };
  return {
    officeId: "office",
    actor: "owner",
    state: "original",
    rawConfig,
    rawProps,
    layout: readRoomLayout(rawConfig),
    shelf: [],
    opposite: null,
    bookedCount: 1,
    bookedRoomIds: ["whale"],
    requiredSeats: { whale: 2 },
    versions: {
      configVersion: 1,
      desksVersion: 1,
      propsVersion: 1,
      transferVersion: 0,
      bookedRooms: ["whale"],
      reservations: 1,
      people: 2,
    },
  };
}
const problem = (code: string) => (error: unknown) => error instanceof VillageProblem && error.code === code;

test("preview and commit use the same office, carry a laptop onto its owner's new desk and account for every raw object", () => {
  const laptop = { ...prop("laptop", "gv-laptop-open-silver"), elevation: 0.8, interaction: note };
  const legacy = { ...prop("unlisted", "previous-model"), untouched: { serial: "abc" } };
  const source = office([laptop, legacy, prop("v1")]),
    before = structuredClone(source);
  const preview = previewOfficeSwitch(source, "th");
  const { layout, shelf } = planOfficeSwitch(source, "th");
  assert.equal(layout.props.filter(p => p.asset.startsWith("activity-")).length, 9);
  assert.deepEqual(source, before);
  assert.deepEqual(layout, preview.layout);
  assert.equal(preview.placed, 1);
  assert.equal(preview.ownedDesks, 1);
  assert.equal(preview.bookings, 1);
  assert.equal(preview.shelfCount, 2);
  assert.equal(spawnProblem(layout), null);
  assert.equal(layout.zones.find((zone) => zone.id === "whale")?.name, "Whale");
  const desk = layout.zones.find((zone) => zone.id === "desk-a")!;
  assert.equal(desk.ownerUsername, "lee");
  const moved = layout.props.find((item) => item.id === laptop.id)!;
  assert.ok(moved?.elevation && moved.elevation > 0);
  assert.ok(Math.abs(desk.x - moved.x) < desk.width / 2 && Math.abs(desk.z - moved.z) < desk.depth / 2);
  assert.equal(roomPropPlacementSupport(layout.props, moved.asset, moved.x, moved.z, moved.rotation)?.elevation, moved.elevation);
  assert.deepEqual(moved.interaction, note);
  assert.deepEqual(
    shelf.find((item) => item.id === "unlisted"),
    legacy,
  );
  assert.equal(shelf.find((item) => item.id === "v1")?.asset, prop("v1").asset);
  const ids = [...shelf, ...layout.props].map((item) => item.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("generated village preview and persisted props include only the enabled sports", () => {
  const source = office();
  const flags = { activityBasketball: true, activityKart: false };
  const preview = previewOfficeSwitch(source, "en", undefined, flags);
  const plan = planOfficeSwitch(source, "en", undefined, flags);
  assert.deepEqual(plan.layout, preview.layout);
  assert.deepEqual(plan.layout.props.filter(p => p.asset.startsWith("activity-")).map(p => p.asset), ["activity-basketball"]);
  assert.deepEqual(plan.rawProps, plan.layout.props);
});

test("a furnished campus with one hundred people keeps every desk and every item, including generated furniture", () => {
  const { layout } = createCampusOfficeDraft({ teamCount: 10, peoplePerTeam: 10, totalPeople: 100, seed: 1 }, "furnished");
  const source = office(layout.props);
  Object.assign(source, { layout, bookedRoomIds: [], bookedCount: 0, requiredSeats: {} });
  source.versions.people = 100;
  const result = planOfficeSwitch(source, "en");
  const desks = new Set(result.layout.zones.filter((zone) => zone.kind === "private").map((desk) => desk.id));
  assert.equal(desks.size, 100);
  assert.ok(layout.zones.filter((zone) => zone.kind === "private").every((desk) => desks.has(desk.id)));
  const items = new Map([...result.layout.props, ...result.shelf].map((item) => [item.id, item.asset]));
  assert.equal(items.size, result.layout.props.length + result.shelf.length);
  assert.ok(layout.props.every((prop) => items.get(prop.id) === prop.asset));
});

test("an occupied desk absent from a saved layout blocks restoring it, while unclaimed desks stay unclaimed", () => {
  const old = office();
  const village = planOfficeSwitch(old, "th");
  const current: VillageSnapshot = {
    ...old,
    state: "village",
    layout: village.layout,
    opposite: {
      id: "1",
      kind: "original",
      createdBy: "owner",
      createdAt: "date",
      desks: [],
      layout: old.layout,
      rawConfig: old.rawConfig,
      rawProps: old.rawProps,
      shelf: [],
    },
  };
  const added = current.layout.zones.find((zone) => zone.kind === "private" && zone.id !== "desk-a")!;
  added.ownerUsername = "owner";
  assert.throws(() => previewOfficeSwitch(current, "en"), problem("desks"));
  delete added.ownerUsername;
  delete current.layout.zones.find((zone) => zone.id === "desk-a")!.ownerUsername;
  const back = previewOfficeSwitch(current, "en");
  assert.equal(back.action, "restore");
  assert.equal(back.ownedDesks, 0);
  assert.equal(back.layout.zones.find((zone) => zone.id === "desk-a")!.ownerUsername, undefined);
});

test("a move refuses a second village, oversized offices, missing rooms and a meeting too large for its replacement", () => {
  const native = { ...office(), layout: generateVillage({ teamCount: 1, peoplePerTeam: 2 }).layout };
  assert.equal(villageStatus(native).state, "native");
  assert.throws(() => planOfficeSwitch(native, "en"), problem("native"));
  const huge = office();
  huge.versions.people = Number.MAX_SAFE_INTEGER;
  assert.throws(() => planOfficeSwitch(huge, "en"), problem("limit"));
  assert.throws(() => previewOfficeSwitch({ ...office(), bookedRoomIds: ["gone"] }, "th"), problem("bookings"));
  assert.throws(() => planOfficeSwitch({ ...office(), requiredSeats: { whale: 100 } }, "en"), problem("bookings"));
});

test("shelf placement avoids people, private desks, walls and the arrival area, and leaves unknown assets alone", () => {
  const layout = planOfficeSwitch(office(), "th").layout;
  const first = placeFromShelf(layout, prop("pot"), [])!;
  assert.ok(first);
  assert.ok(Math.hypot(first.x - layout.spawnPoint!.x, first.z - layout.spawnPoint!.z) > 3);
  const second = placeFromShelf(layout, prop("pot"), [first])!;
  assert.ok(second);
  assert.notDeepEqual(first, second);
  assert.equal(spawnProblem({ ...layout, props: [...layout.props, second] }), null);
  assert.ok(!layout.zones.some((zone) => Math.abs(zone.x - second.x) < zone.width / 2 && Math.abs(zone.z - second.z) < zone.depth / 2));
  assert.equal(placeFromShelf(layout, prop("old", "previous-model"), []), null);
  assert.equal(placeFromShelf({ ...layout, dimensions: { width: 2, depth: 2 } }, prop("pot"), []), null);
  assert.equal(shelfPlacementId("pot", [{ id: "pot" }, { id: "prop-shelf-1" }], [prop("pot"), prop("prop-shelf-2")]), "prop-shelf-3");
  assert.equal(shelfPlacementId("pot", [], [prop("pot")]), "pot");
});

test("a personal note gets the last space on the same desk before a generated decoration", () => {
  const decoration = { ...prop("v124", "gv-laptop-open-silver"), elevation: 0.75 };
  const personal = { ...decoration, id: "prop-accounting", interaction: note };
  const plan = planOfficeSwitch(office([decoration, personal]), "th");
  assert.deepEqual(plan.layout.props.find((item) => item.id === personal.id)?.interaction, note);
  assert.ok(plan.shelf.some((item) => item.id === decoration.id));
});

test("missing, duplicated and impossible IDs receive stable, unique shelf entries without changing the raw original", () => {
  const original = [
    prop("same"),
    prop("same", "gv-laptop-open-silver"),
    { asset: "unsupported", custom: "A" },
    { id: "legacy-1", asset: "missing-model" },
    { id: "x".repeat(200), asset: "retired" },
    null,
  ];
  const source = office(structuredClone(original));
  const { shelf, layout } = planOfficeSwitch(source, "en");
  assert.deepEqual(source.rawProps, original);
  assert.equal(shelf.length, original.length);
  const ids = [...shelf, ...layout.props].map((item) => item.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(shelf.every((item) => item.id && item.id.length <= 128));
  assert.deepEqual(
    shelf.map((item) => item.asset),
    original.map((item) => item?.asset ?? ""),
  );
  assert.deepEqual(shelf, planOfficeSwitch(source, "en").shelf);
});
