import assert from "node:assert/strict";
import test from "node:test";
import { ROOM_PROP_CATALOG, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";
import { createOfficeEditingCommands, type ChangeDraft, type EditingSnapshot } from "./officeEditingCommands.js";
import { EMPTY_HAND, readySetInHand } from "./placeSet.js";

const chair = ROOM_PROP_CATALOG.find(item => item.interaction === "sit")!;
const small = ROOM_PROP_CATALOG.find(item => item.placementClass === "small" && !item.allowFloorPlacement)!;
const building = ROOM_PROP_CATALOG.find(item => item.editorRole === "building-prefab")!;
const item = (id: string, x = 0): RoomLayoutProp => ({ id, asset: chair.asset, width: chair.width, depth: chair.depth, collision: chair.collision, x, z: 0, rotation: 0 });
const map = (props: RoomLayoutProp[] = []): RoomLayout => ({ version: 1, zones: [], walls: [], doors: [], props, dimensions: { width: 60, depth: 60 }, spawnPoint: { x: 0, z: 0 } });
function setup(rest: Partial<EditingSnapshot> = {}, refused = false) {
  const initial = rest.draft ?? [], snapshot: EditingSnapshot = { layout: map(initial), dimensions: { width: 60, depth: 60 }, draft: initial, selection: { primary: null, extra: [] }, inHand: EMPTY_HAND, hasOffice: true, ...rest };
  let props = initial, layout = snapshot.layout ?? map(), primary = snapshot.selection.primary, extra = snapshot.selection.extra, hand = snapshot.inHand, counter = 0;
  const events: { action: string; value?: unknown }[] = [];
  const update = <T>(now: T, next: T | ((current: T) => T)) => typeof next === "function" ? (next as (current: T) => T)(now) : next;
  const changeFurniture: ChangeDraft<RoomLayoutProp[]> = next => { events.push({ action: "furniture" }); props = update(props, next); };
  const commands = createOfficeEditingCommands(snapshot, {
    changeFurniture, changeMap: next => { events.push({ action: "map" }); layout = update(layout, next); },
    selectPrimary: next => { primary = typeof next === "function" ? next(primary) : next; events.push({ action: "primary", value: primary }); },
    selectExtra: next => { extra = next; events.push({ action: "extra", value: extra }); },
    setInHand: next => { hand = next; events.push({ action: "hand", value: next }); },
    setError: value => { events.push({ action: "error", value }); }, setMapError: value => { events.push({ action: "map-error", value }); }, clearMapTool: () => { events.push({ action: "tool-clear" }); },
    feedback: { refused: () => refused, warn: () => {} }, newId: kind => `${kind}-${++counter}`,
  });
  return { commands, events, state: () => ({ props, layout, primary, extra, hand, counter }), props: (next: RoomLayoutProp[]) => { props = next; }, primary: (next: string | null) => { primary = next; } };
}
test("duplicate reads the render snapshot, appends to latest draft, preserves nested references and has one history change", () => {
  const source = { ...item("old"), interaction: { kind: "note" as const, title: "Keep", text: "Note" } };
  const work = setup({ draft: [source] }), latest = item("latest", 12);
  work.props([latest]); work.commands.duplicateOfficeProp(source.id);
  assert.equal(work.state().props[0], latest);
  const copy = work.state().props[1]!;
  assert.equal(copy.interaction, source.interaction); assert.equal(copy.id, "prop-1");
  assert.equal(work.state().primary, copy.id);
  assert.deepEqual(work.events.map(event => event.action), ["furniture", "primary", "error"]);
});
test("unknown assets and missing duplicate sources do nothing; unsupported furniture still selects its generated id", () => {
  const work = setup();
  work.commands.placeOfficeProp("not-a-prop", { x: 0, z: 0 }); work.commands.duplicateOfficeProp("missing");
  assert.equal(work.events.length, 0); assert.equal(work.state().counter, 0);
  work.commands.placeOfficeProp(small.asset, { x: 0, z: 0, elevation: 99 });
  assert.equal(work.state().props.length, 0); assert.equal(work.state().primary, "prop-1");
  assert.deepEqual(work.events.map(event => event.action), ["furniture", "primary"]);
});
test("move uses the latest furniture draft but keep the captured dimensions and selection", () => {
  const first = item("one"), second = item("two", 4), addedLater = item("later", 15);
  const work = setup({ draft: [first, second], selection: { primary: "one", extra: ["two"] } });
  work.props([first, second, addedLater]); work.commands.moveOfficeProp("one", { x: 5, z: 8 });
  assert.deepEqual(work.state().props.slice(0, 2).map(prop => [prop.x, prop.z]), [[5, 8], [9, 8]]);
  assert.equal(work.state().props[2], addedLater);
});
test("ready sets preserve refuse/commit/put-away order and append as one undo transaction", () => {
  const held = readySetInHand("lounge", 1), work = setup({ inHand: held });
  work.commands.placeOfficeSet({ x: 15.3, z: 14.8 });
  assert.ok(work.state().props.length > 1); assert.equal(work.state().hand, EMPTY_HAND);
  assert.deepEqual(work.events.map(event => event.action), ["error", "furniture", "hand", "error"]);
  const refused = setup({ inHand: held }); refused.commands.placeOfficeSet({ x: 0, z: 0 });
  assert.equal(refused.state().props.length, 0); assert.equal(refused.state().hand, held);
  assert.deepEqual(refused.events.map(event => event.action), ["error"]); assert.equal(typeof refused.events[0]?.value, "string");
});
test("a refused furniture placement preserves the draft but still updates the primary selection", () => {
  const prior = item("prior", 12), work = setup({ draft: [prior] }, true);
  work.commands.placeOfficeProp(chair.asset, { x: 4, z: 5 });
  assert.deepEqual(work.state().props, [prior]); assert.equal(work.state().primary, "prop-1");
});
test("building placement rejects non-building assets and otherwise uses its own id and one layout update", () => {
  const work = setup(); work.commands.placeMapBuilding(chair.asset, { x: 0, z: 0 });
  assert.equal(work.events.length, 0);
  work.commands.placeMapBuilding(building.asset, { x: 100, z: -100, elevation: 99 });
  assert.equal(work.state().layout.props[0]?.id, "map-building-1");
  assert.equal(work.state().layout.props[0]?.rotation, 0);
  assert.equal(work.state().layout.props[0]?.x, 30 - building.width / 2);
  assert.equal(work.state().layout.props[0]?.elevation, undefined);
  assert.deepEqual(work.events.map(event => event.action), ["map", "primary"]);
});
test("deletion clears only a still-matching primary; Shift and box selection retain the render snapshot", () => {
  const work = setup({ draft: [item("one"), item("two", 4)], selection: { primary: "one", extra: ["two"] } });
  work.primary("two"); work.commands.deleteOfficeProp("one");
  assert.equal(work.state().primary, "two"); assert.deepEqual(work.state().extra, ["two"]);
  work.commands.selectMapItem("one", { additive: true });
  assert.equal(work.state().primary, "two"); assert.deepEqual(work.state().extra, []);
  work.commands.selectMapItems(["three"], { additive: true });
  assert.deepEqual([work.state().primary, work.state().extra], ["one", ["two", "three"]]);
});
test("arrival updates the captured layout directly, reports refusal, and clears the tool only on success", () => {
  const work = setup(); const point = { x: 10, z: 10 };
  work.commands.saveMapSpawnPoint(point);
  assert.equal(work.state().layout.spawnPoint, point);
  assert.deepEqual(work.events.map(event => event.action), ["map-error", "map", "tool-clear"]);
  const bad = setup(); bad.commands.saveMapSpawnPoint({ x: 1000, z: 1000 });
  assert.deepEqual(bad.events.map(event => event.action), ["map-error"]); assert.equal(typeof bad.events[0]?.value, "string");
  const absent = setup({ hasOffice: false }); absent.commands.saveMapSpawnPoint(point); assert.equal(absent.events.length, 0);
});


test("duplicate failure reports the blocked copy while preserving hand, selection and history", () => {
  const source = item("one"), blockedMap = map([source]);
  blockedMap.walls = [{ id: "blocked", axis: "horizontal", x: 0, z: 0, length: 100, thickness: 100, height: 2, color: "#445566" }];
  const work = setup({ draft: [source], layout: blockedMap, selection: { primary: source.id, extra: [] } });
  work.commands.duplicateOfficeProp(source.id);
  assert.deepEqual(work.state().props, [source]); assert.equal(work.state().primary, source.id);
  assert.equal(work.state().counter, 0);
  assert.deepEqual(work.events.map(event => event.action), ["error"]);
  assert.equal(typeof work.events[0]?.value, "string");
});

test("building rotate, move and delete each update the current map once and keep unrelated object references", () => {
  const old = { ...item("building"), asset: building.asset, width: building.width, depth: building.depth }, other = item("other", 20);
  const work = setup({ layout: map([old, other]), selection: { primary: old.id, extra: [other.id] } });
  work.commands.rotateMapBuilding(old.id);
  assert.equal(work.state().layout.props[0]?.rotation, Math.PI / 2);
  work.commands.moveMapBuilding(old.id, { x: 4, z: 5, elevation: 99 });
  assert.equal(work.state().layout.props[0]?.x, 4); assert.equal(work.state().layout.props[0]?.elevation, undefined);
  assert.equal(work.state().layout.props[1], other);
  work.commands.deleteMapBuilding(old.id);
  assert.deepEqual(work.state().layout.props, [other]); assert.equal(work.state().primary, null);
  assert.deepEqual(work.state().extra, [other.id]);
  assert.deepEqual(work.events.map(event => event.action), ["map", "map", "map", "primary"]);
});

test("a whole ready set is one actual editor-history step and redo restores its exact object references", async () => {
  const { EditorSession } = await import("./editorSession.js"), { furnitureRules } = await import("./editorRules.js");
  const session = new EditorSession<RoomLayoutProp[]>({ ...furnitureRules, store: () => null, onClosed: () => {},
    send: async (_base, draft, version) => ({ kind: "saved", value: draft, version, note: "", stay: false }) });
  session.open([], 1);
  let count = 0;
  const commands = createOfficeEditingCommands({ layout: map(), dimensions: { width: 60, depth: 60 }, draft: [], selection: { primary: null, extra: [] },
    inHand: readySetInHand("lounge", 3), hasOffice: true }, {
    changeFurniture: session.change, changeMap: () => {}, selectPrimary: () => {}, selectExtra: () => {}, setInHand: () => {}, setError: () => {}, setMapError: () => {}, clearMapTool: () => {},
    feedback: { refused: () => false, warn: () => {} }, newId: kind => `${kind}-${++count}`,
  });
  commands.placeOfficeSet({ x: 15, z: 15 });
  const changed = session.draft();
  assert.ok(changed && changed.length > 1);
  assert.equal(session.read().open?.history.past.length, 1);
  session.undo(); assert.deepEqual(session.draft(), []);
  session.redo(); assert.equal(session.draft(), changed);
});


test("successful furniture placement and rotation retain newer draft items and each make one history step", async () => {
  const { EditorSession } = await import("./editorSession.js"), { furnitureRules } = await import("./editorRules.js");
  const original = item("original"), newer = item("newer", 15);
  const session = new EditorSession<RoomLayoutProp[]>({ ...furnitureRules, store: () => null, onClosed: () => {},
    send: async (_base, draft, version) => ({ kind: "saved", value: draft, version, note: "", stay: false }) });
  session.open([original], 1);
  let count = 0;
  const commands = createOfficeEditingCommands({ layout: map([original]), dimensions: { width: 60, depth: 60 }, draft: [original],
    selection: { primary: null, extra: [] }, inHand: EMPTY_HAND, hasOffice: true }, {
    changeFurniture: session.change, changeMap: () => {}, selectPrimary: () => {}, selectExtra: () => {}, setInHand: () => {}, setError: () => {}, setMapError: () => {}, clearMapTool: () => {},
    feedback: { refused: () => false, warn: () => {} }, newId: kind => `${kind}-${++count}`,
  });
  session.change([original, newer]);
  const before = session.draft()!, steps = session.read().open!.history.past.length;
  commands.placeOfficeProp(chair.asset, { x: 5, z: 5 });
  const placed = session.draft()!;
  assert.equal(placed.length, 3); assert.equal(placed[0], original); assert.equal(placed[1], newer);
  assert.equal(session.read().open!.history.past.length, steps + 1);
  const added = placed[2]!;
  commands.rotateOfficeProp(added.id);
  const rotated = session.draft()!;
  assert.equal(rotated.length, 3); assert.equal(rotated[0], original); assert.equal(rotated[1], newer);
  assert.notEqual(rotated[2], added); assert.equal(rotated[2]?.rotation, Math.PI / 2);
  assert.equal(session.read().open!.history.past.length, steps + 2);
  session.undo(); assert.equal(session.draft(), placed);
  session.undo(); assert.equal(session.draft(), before);
  session.redo(); session.redo(); assert.equal(session.draft(), rotated);
});
