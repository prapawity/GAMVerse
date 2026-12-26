import assert from "node:assert/strict";
import test from "node:test";
import { ROOM_PROP_CATALOG, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";
import { personSettings } from "../../settings/browserSettings.js";
import { sayNow } from "../words/sayNow.js";
import { createPlacementFeedback, type PlacementPerson } from "./placementFeedback.js";

const definition = ROOM_PROP_CATALOG.find(item => item.interaction === "sit")!;
const chair = (id: string, x = 0, z = 0): RoomLayoutProp => ({ id, asset: definition.asset, width: 1, depth: 1, x, z, rotation: 0, collision: true });
const layout: RoomLayout = { version: 1, props: [], zones: [], walls: [], doors: [] };
test("refusal reads the latest people and own id, excluding away, undetailed, seated and vehicle occupants", () => {
  let own = "me";
  let people = new Map<string, PlacementPerson>([
    ["me", { x: 0, z: 0, presence: "online", hasDetailedPosition: true }],
    ["away", { x: 0, z: 0, presence: "away", hasDetailedPosition: true }],
    ["far", { x: 0, z: 0, presence: "online", hasDetailedPosition: false }],
    ["seat", { x: 0, z: 0, presence: "online", hasDetailedPosition: true, sittingPropId: "chair" }],
    ["car", { x: 0, z: 0, presence: "online", hasDetailedPosition: true, vehicleId: "car" }],
  ]);
  const queued: (() => void)[] = [], messages: (string | null)[] = [];
  const feedback = createPlacementFeedback(layout, () => people, () => own, message => { messages.push(message); }, callback => { queued.push(callback); });
  assert.equal(feedback.refused(chair("new"), []), false);
  assert.equal(messages.length, 0);
  own = "other";
  assert.equal(feedback.refused(chair("new"), []), true);
  people = new Map();
  assert.equal(feedback.refused(chair("new"), []), false);
  queued.forEach(callback => callback());
  assert.equal(messages[0], null); assert.equal(typeof messages[1], "string"); assert.equal(messages[2], null);
});
test("clear and inaccessible-seat warning retain microtask order and use language at execution", () => {
  const queued: (() => void)[] = [], messages: (string | null)[] = [], seat = chair("seat");
  const blockers = [chair("north", 0, -1), chair("south", 0, 1), chair("west", -1, 0), chair("east", 1, 0)];
  const feedback = createPlacementFeedback(layout, () => [], () => null, message => { messages.push(message); }, callback => { queued.push(callback); });
  assert.equal(feedback.refused(seat, blockers), false);
  feedback.warn(seat, [...blockers, seat]);
  assert.equal(queued.length, 2); assert.deepEqual(messages, []);
  const before = personSettings.shown().language;
  try {
    personSettings.change({ language: "th" });
    queued.forEach(callback => callback());
    assert.deepEqual(messages, [null, sayNow("editor.noSeatWay")]);
  } finally { personSettings.change({ language: before }); }
});
test("no visible layout does not check people or queue any feedback", () => {
  const feedback = createPlacementFeedback(null, () => { throw new Error("must not read people"); }, () => null, () => assert.fail("no message"), () => assert.fail("no microtask"));
  assert.equal(feedback.refused(chair("new"), []), false); feedback.warn(chair("new"), []);
});
