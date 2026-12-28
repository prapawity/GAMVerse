import assert from "node:assert/strict";
import test from "node:test";
import { SchemaSerializer, type Client } from "@colyseus/core";
import { WebSocketClient } from "@colyseus/ws-transport";
import { OfficeState } from "@gammyverse/shared";
import { decodeServerFrame, DETAIL_FIELDS, encodeServerFrame, type StateFrame } from "@gammyverse/shared/officeProtocol";
import { arrivingPlayer } from "../arrivingPlayer.js";
import { PlayerSpatialInterest } from "../playerSpatialInterest.js";
import { OFFICE_BUFFER_LIMIT_BYTES, writeOfficeFrame } from "./officeClient.js";
import { captureOffice, OfficeProjection } from "./projection.js";
import { officeProtocolPreference } from "./preference.js";
import { measureOfficeFrames } from "./roomTransport.js";

test("observer-specific state never puts hidden poses, acknowledgments or account data on the wire", () => {
  const state = new OfficeState();
  new SchemaSerializer<OfficeState>().reset(state);
  const player = (username: string, x: number) => arrivingPlayer({ username, officeRole: "user", characterId: "a" }, { x, z: 0 }, 260);
  const far = player("far", 180);
  Object.assign(far, { x: 187.375, vehiclePropX: 188.375, lastMoveSeq: 999, sessionToken: "private-secret", email: "private@example.org" });
  state.players.set("near", player("near", 0));
  state.players.set("far", far);
  const interest = new PlayerSpatialInterest(), projection = new OfficeProjection();
  const observer = { sessionId: "near" } as Client;
  function read() {
    interest.sync([observer], state.players);
    const frame = projection.next(captureOffice(state), observer);
    if (!frame) return null;
    const bytes = encodeServerFrame(frame);
    assert.ok(!Buffer.from(bytes).includes("private"));
    return decodeServerFrame(bytes) as StateFrame;
  }
  const full = read()!;
  const hidden = full.changes[1]!;
  assert.ok(hidden.op === "add");
  assert.equal(hidden.fields.hasDetailedPosition, false);
  assert.equal(hidden.fields.worldVersion, 4);
  assert.equal(hidden.fields.markerX, 180);
  for (const key of DETAIL_FIELDS) assert.ok(!(key in hidden.fields));
  far.x += 1;
  far.lastMoveSeq++;
  assert.equal(read(), null);
  far.markerX = 181;
  assert.deepEqual(read()?.changes, [{ op: "update", slot: 1, fields: { markerX: 181 } }]);
  far.x = 5;
  const visible = read()!.changes[0]!;
  assert.ok(visible.op === "update");
  assert.equal(visible.fields.hasDetailedPosition, true);
  for (const key of DETAIL_FIELDS) assert.equal(visible.fields[key], far[key]);
  far.x = 200;
  assert.deepEqual(read()?.changes, [{ op: "update", slot: 1, fields: { hasDetailedPosition: false } }]);
  far.x = 201;
  assert.equal(read(), null);
});

test("a receiver with a full send queue is terminated before queuing another frame", () => {
  let writes = 0, closed = 0;
  const socket = { readyState: 1, bufferedAmount: OFFICE_BUFFER_LIMIT_BYTES - 1, close() {}, terminate() { closed++; }, send() { writes++; } };
  writeOfficeFrame(socket, new Uint8Array(1));
  writeOfficeFrame(socket, new Uint8Array(2));
  assert.deepEqual({ writes, closed }, { writes: 1, closed: 1 });
  const sdk = new WebSocketClient("example", socket as unknown as WebSocketClient["ref"]);
  measureOfficeFrames(sdk);
  sdk.raw(new Uint8Array(1));
  sdk.raw(new Uint8Array(2));
  assert.deepEqual({ writes, closed }, { writes: 2, closed: 2 });
});

test("the trial is off by default, fails closed on typos and can select individual offices", () => {
  const a = "aaaaaaaa-1111-4111-8111-000000000000", b = "bbbbbbbb-1111-4111-8111-000000000000";
  for (const value of [undefined, "", "true", "*", a + ",wrong", "all," + a]) assert.equal(officeProtocolPreference(value)(a), false);
  assert.equal(officeProtocolPreference(a)(b), false);
  assert.equal(officeProtocolPreference(a + ", " + b)(b), true);
  assert.equal(officeProtocolPreference("all")(b), true);
  assert.equal(officeProtocolPreference("all")("invalid"), false);
  assert.equal(officeProtocolPreference("all", 1024)(a), true);
  assert.equal(officeProtocolPreference("all", 1025)(a), false);
  assert.equal(officeProtocolPreference(a, 1025)(a), false);
});
