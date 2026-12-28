import assert from "node:assert/strict";
import test from "node:test";
import { ClientState, getMessageBytes, Protocol, SchemaSerializer, type Client } from "@colyseus/core";
import { Encoder } from "@colyseus/schema";
import {
  DEFAULT_CHARACTER_ID, OfficeState, REALTIME_TICK_RATE_HZ, WORLD, movePlayer, resolvePlayerFacing,
} from "@gammyverse/shared";
import { encodeClientFrame, encodeServerFrame } from "@gammyverse/shared/officeProtocol";
import { arrivingPlayer } from "../arrivingPlayer.js";
import { PlayerSpatialInterest } from "../playerSpatialInterest.js";
import { captureOffice, OfficeProjection } from "./projection.js";

const PEOPLE_COUNT = 140;
const DURATION_S = 60;
const STEP_S = 1 / REALTIME_TICK_RATE_HZ;
const MAX_RATIO = 1.15;
const INITIAL_BUFFER_BYTES = 64 * 1024;
const directions = [{ x: 1, z: 0 }, { x: 1, z: 1 }, { x: 0, z: 1 }, { x: -1, z: 1 },
  { x: -1, z: 0 }, { x: -1, z: -1 }, { x: 0, z: -1 }, { x: 1, z: -1 }];

/** Record the outputs of TS movement once. A crowded open floor, changing direction every second.
 * All 140 viewers can see everyone, so each receives the same number of bytes. */
function recordWalk(starts: { x: number; z: number }[]) {
  const world = { ...WORLD, width: 200, depth: 200, walls: [], obstacles: [], collisionGrid: undefined };
  const places = starts.slice();
  return Array.from({ length: DURATION_S * REALTIME_TICK_RATE_HZ }, (_, tick) => places.map((place, index) => {
    const input = { ...directions[(index + Math.floor(tick * STEP_S)) % directions.length]!, moveSeq: tick + 1, sprint: false };
    const next = places[index] = movePlayer(place, input, STEP_S, world);
    const rotation = resolvePlayerFacing({ input, currentRotation: 0, inVehicle: false, seated: false });
    return { ...next, rotation, input };
  }));
}

test("v1 stays within 115% of the installed Colyseus encoding over the same recorded minute", () => {
  Encoder.BUFFER_SIZE = INITIAL_BUFFER_BYTES;
  const state = new OfficeState(), schema = new SchemaSerializer<OfficeState>(), projection = new OfficeProjection();
  state.spotlightEpoch = "example";
  schema.reset(state);
  const starts = Array.from({ length: PEOPLE_COUNT }, (_, i) => ({ x: i % 14 * 2 - 14, z: Math.floor(i / 14) * 2 - 10 }));
  const movement = recordWalk(starts);
  const players = starts.map((start, index) => {
    const username = "person" + index;
    const player = arrivingPlayer({ username, characterId: DEFAULT_CHARACTER_ID, officeRole: "user" }, start, 4);
    state.players.set(username, player);
    return player;
  });
  let oldDown = 0, newDown = 0, oldUp = 0, newUp = 0;
  const client = { sessionId: "person0", state: ClientState.JOINED, raw: (bytes: Uint8Array) => { oldDown += bytes.length; } } as Client;
  new PlayerSpatialInterest().sync([client], state.players);
  // One baseline each. Drain initial adds before starting measurement.
  schema.applyPatches([client], state);
  const oldFull = schema.getFullState(client).length;
  const newFull = encodeServerFrame(projection.next(captureOffice(state), client)!).length;
  oldDown = oldFull;
  newDown = newFull;
  for (const tick of movement) {
    for (const [i, { x, z, rotation, input }] of tick.entries()) {
      const player = players[i]!;
      player.x = x; player.z = z; player.rotation = rotation; player.lastMoveSeq = input.moveSeq;
      if (input.moveSeq % REALTIME_TICK_RATE_HZ === 0) {
        player.markerX = x; player.markerZ = z; player.markerRotation = rotation;
      }
    }
    const payload = tick[0]!.input;
    oldUp += getMessageBytes.raw(Protocol.ROOM_DATA, "input", payload).length;
    newUp += encodeClientFrame({ type: "event", event: "input", payload }).length;
    schema.applyPatches([client], state);
    const patch = projection.next(captureOffice(state), client)!;
    assert.equal(patch.changes.length, PEOPLE_COUNT);
    newDown += encodeServerFrame(patch).length;
  }
  console.info("Application bytes over 60s per line", { oldFull, newFull, oldDown, newDown, oldUp, newUp });
  assert.ok(newUp <= MAX_RATIO * oldUp);
  assert.ok(newDown <= MAX_RATIO * oldDown);
  assert.ok(newDown + newUp <= MAX_RATIO * (oldDown + oldUp));
});
