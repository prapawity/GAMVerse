import assert from "node:assert/strict";
import test from "node:test";
import {
  OFFICE_CLIENT_FRAME_BYTES, OFFICE_KIND, OFFICE_PROTOCOL_VERSION, OFFICE_SERVER_FRAME_BYTES,
  applyOfficeState, createOfficeView, decodeClientFrame, decodeServerFrame, encodeClientFrame, encodeServerFrame,
  type StateFrame,
} from "./index.js";
import { stateExamples } from "../../tools/officeProtocolCorpus.js";

function json(value: unknown) {
  const body = new TextEncoder().encode(JSON.stringify(value));
  const bytes = new Uint8Array(body.length + 2);
  bytes.set([OFFICE_PROTOCOL_VERSION, OFFICE_KIND.json]);
  bytes.set(body, 2);
  return bytes;
}
const officeId = "abcdef01-2222-4444-8888-000000000000";

test("join takes only a canonical office, tab, position wish and flags; no credentials in frames", () => {
  for (const options of [
    { officeId: officeId.toUpperCase() }, { officeId, tab: "bad" }, { officeId, comeback: true },
    { officeId, mapByHttp: "yes" }, { officeId, token: "secret" }, { officeId, lastPosition: { x: 1 } },
    { officeId, lastPosition: { x: "0", z: 1 } }, { officeId, role: "owner" },
  ]) assert.equal(decodeClientFrame(json({ type: "join", options })), null);
  const options = { officeId, lastPosition: { x: 0.1, z: 2 }, tab: "office_tab", comeback: true as const };
  assert.deepEqual(decodeClientFrame(encodeClientFrame({ type: "join", options })), { type: "join", options });
});

test("movement preserves binary64 inputs and omitted flags; read from any byte offset", () => {
  for (const sprint of [true, false, undefined]) for (const moveSeq of [1, 4294967295, undefined]) for (const facingYaw of [Math.PI, undefined]) {
    const payload = { x: 1 / 3, z: -1, ...(sprint !== undefined && { sprint }), ...(moveSeq && { moveSeq }), ...(facingYaw && { facingYaw }) };
    const input = { type: "event", event: "input", payload } as const;
    const bytes = encodeClientFrame(input);
    assert.deepEqual(decodeClientFrame(Uint8Array.of(0, ...bytes).subarray(1)), input);
    assert.equal(decodeServerFrame(bytes), null);
    for (let i = 0; i < bytes.length; i++) assert.equal(decodeClientFrame(bytes.subarray(0, i)), null);
    for (const flag of [2, 16, 255]) { bytes[2] = flag; assert.equal(decodeClientFrame(bytes), null); }
  }
});

test("decoders refuse unknown versions, excess bytes, nesting, counts, bad UTF-8 and nonfinite numbers", () => {
  for (const [decode, limit] of [[decodeClientFrame, OFFICE_CLIENT_FRAME_BYTES], [decodeServerFrame, OFFICE_SERVER_FRAME_BYTES]] as const) {
    const good = json({ type: decode === decodeClientFrame ? "ping" : "pong" });
    const padded = new Uint8Array(limit + 1).fill(32);
    padded.set(good);
    assert.ok(decode(padded.subarray(0, limit)));
    assert.equal(decode(padded), null);
    good[0]++;
    assert.equal(decode(good), null);
    assert.equal(decode(Uint8Array.of(OFFICE_PROTOCOL_VERSION, OFFICE_KIND.json, 255)), null);
  }
  const layout = { props: [], walls: [], doors: [], zones: [] };
  const map = (extra: object) => json({ type: "event", event: "office-map", payload: { config: { layout, ...extra }, revision: 1, configVersion: 1, desksVersion: 1 } });
  assert.ok(decodeServerFrame(map({})));
  assert.equal(decodeServerFrame(map({ layout: { ...layout, props: [{ id: "chair", asset: "seat", x: "1", z: 0 }] } })), null);
  assert.equal(decodeServerFrame(map({ nested: { sessionToken: "never" } })), null);
  assert.equal(decodeServerFrame(map({ entries: Array(250001).fill(0) })), null);
  let deep: object = {};
  for (let i = 0; i < 35; i++) deep = { deep };
  assert.equal(decodeServerFrame(map(deep)), null);
  for (const n of [NaN, Infinity, -Infinity]) {
    const movement = encodeClientFrame({ type: "event", event: "input", payload: { x: 1, z: 0 } });
    new DataView(movement.buffer).setFloat64(3, n, true);
    assert.equal(decodeClientFrame(movement), null);
    const state = encodeServerFrame({ type: "patch", changes: [{ op: "update", slot: 0, fields: { z: 1 } }] });
    new DataView(state.buffer).setFloat32(7, n, true);
    assert.equal(decodeServerFrame(state), null);
  }
});

test("state replay rounds poses once, keeps float64 time and unsigned integers, clears detail and removes people", () => {
  const view = createOfficeView();
  const frames = stateExamples.map(example => decodeServerFrame(encodeServerFrame(example)) as StateFrame);
  assert.equal(applyOfficeState(view, frames[1]!), false);
  assert.ok(applyOfficeState(view, frames[0]!));
  const alice = view.players.get("person_1")!;
  assert.equal(alice.x, Math.fround(1 / 3));
  assert.equal(alice.lastMoveSeq, 4294967295);
  assert.equal(alice.worldVersion, 255);
  assert.equal(alice.gestureStartedAtMs, 1700000000000.5);
  assert.equal(view.spotlightUsernames.get("alice"), true);
  assert.ok(applyOfficeState(view, frames[1]!));
  const bob = view.players.get("person_2")!;
  assert.equal(bob.hasDetailedPosition, false);
  assert.equal(applyOfficeState(view, { type: "patch", changes: [
    { op: "update", slot: 0, fields: { x: 777 } }, { op: "update", slot: 256, fields: { x: 999 } },
  ] }), false);
  assert.equal(alice.x, 2.25);
  assert.ok(applyOfficeState(view, frames[2]!));
  assert.equal(bob.x, Math.fround(1 / 3));
  assert.ok(applyOfficeState(view, frames[3]!));
  assert.equal(bob.x, 0);
  assert.equal(bob.lastMoveSeq, 0);
  assert.ok(applyOfficeState(view, frames[4]!));
  assert.equal(view.players.has("person_2"), false);
  assert.equal(view.spotlightUsernames.size, 0);
});

test("no truncated, ambiguous or trailing state, no hidden field on a downgrade", () => {
  for (const example of stateExamples) {
    const bytes = encodeServerFrame(example);
    for (let i = 0; i < bytes.length; i++) assert.equal(decodeServerFrame(bytes.subarray(0, i)), null);
    assert.equal(decodeServerFrame(Uint8Array.of(...bytes, 0)), null);
    bytes[2] = bytes[3] = 255;
    assert.equal(decodeServerFrame(bytes), null);
  }
  assert.throws(() => encodeServerFrame({ type: "patch", changes: [{ op: "update", slot: 0, fields: { hasDetailedPosition: false, x: 5 } }] }));
  assert.throws(() => encodeServerFrame({ type: "patch", changes: [{ op: "remove", slot: 0 }, { op: "remove", slot: 0 }] }));
  assert.throws(() => encodeServerFrame({ type: "patch", changes: [{ op: "update", slot: 0, fields: { worldVersion: 256 } }] }));
});
