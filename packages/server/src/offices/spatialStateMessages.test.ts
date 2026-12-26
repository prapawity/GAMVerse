import assert from "node:assert/strict";
import test from "node:test";
import type { Client } from "@colyseus/core";
import { MAP_REVISION_EVENT, SIGNAL_TIME_EVENT } from "@gammyverse/shared";
import { registerSpatialStateMessages } from "./spatialStateMessages.js";
test("every spatial refresh preserves its messages and adds one current server timestamp", (t) => {
  let elapsedMs = 1000,
    handler: ((client: Client) => void) | undefined;
  t.mock.method(performance, "now", () => elapsedMs);
  const sent: { event: string; payload: unknown }[] = [];
  const client = { sessionId: "person", send: (event: string, payload: unknown) => sent.push({ event, payload }) } as unknown as Client;
  registerSpatialStateMessages(
    {
      onMessage: (event, fn) => {
        assert.equal(event, "request-spatial-state");
        handler = fn;
      },
    },
    (id) => {
      assert.equal(id, "person");
      return {
        spotlight: { epoch: "test" },
        sessionIds: ["neighbor"],
        groupId: "group",
        meetingId: "meeting",
        meetingActive: true,
        zoneIds: ["locked"],
        editorUsername: "editor",
        revision: 9,
      };
    },
    (c) => c.send("media-zone", { id: "private" }),
  );
  assert.deepEqual(sent, [], "registration emits no periodic traffic");
  const expected = [
    { event: "spotlight-state", payload: { epoch: "test" } },
    { event: "proximity", payload: { sessionIds: ["neighbor"] } },
    { event: "proximity-group", payload: { groupId: "group" } },
    { event: "meeting-zone", payload: { meetingId: "meeting", active: true } },
    { event: "media-zone", payload: { id: "private" } },
    { event: "zone-locks", payload: { zoneIds: ["locked"] } },
    { event: "map-edit-lock", payload: { editorUsername: "editor" } },
    { event: MAP_REVISION_EVENT, payload: { revision: 9 } },
  ];
  handler!(client);
  assert.deepEqual(sent, [...expected, { event: SIGNAL_TIME_EVENT, payload: { nowMs: performance.timeOrigin + elapsedMs } }]);
  sent.length = 0;
  elapsedMs += 2000;
  handler!(client);
  assert.deepEqual(sent, [...expected, { event: SIGNAL_TIME_EVENT, payload: { nowMs: performance.timeOrigin + elapsedMs } }]);
});

import { GESTURES, PlayerState } from "@gammyverse/shared";
import { PersonSignals } from "./personSignals.js";
import { signalTimestampMs } from "./signalTimestamp.js";

test("gestures and spatial synchronization share epoch time across a backward wall clock correction", (t) => {
  let elapsedMs = 1000;
  let wallMs = performance.timeOrigin + elapsedMs;
  t.mock.method(performance, "now", () => elapsedMs);
  t.mock.method(Date, "now", () => wallMs);
  const player = new PlayerState();
  player.presence = "online";
  const handlers = new Map<string, (client: Client, payload?: unknown) => void>();
  const room = {
    onMessage: (event: string, handler: (client: Client, payload?: unknown) => void) => {
      handlers.set(event, handler);
    },
  };
  const sent: Array<{ event: string; payload: unknown }> = [];
  const client = {
    sessionId: "person",
    send: (event: string, payload: unknown) => {
      sent.push({ event, payload });
    },
  } as unknown as Client;
  new PersonSignals(() => player).register(room);
  registerSpatialStateMessages(
    room,
    () => ({
      spotlight: undefined,
      sessionIds: [],
      groupId: null,
      meetingId: "",
      meetingActive: false,
      zoneIds: [],
      editorUsername: null,
      revision: 0,
    }),
    () => {},
  );
  const gesture = GESTURES[0]!.id;
  handlers.get("gesture")!(client, { id: gesture });
  const originalStart = player.gestureStartedAtMs;
  assert.equal(originalStart, wallMs, "epoch time agrees before the wall clock is corrected");
  wallMs -= 30_000;
  elapsedMs += 200;
  handlers.get("gesture")!(client, { id: gesture });
  handlers.get("request-spatial-state")!(client);
  const sync = sent.find((message) => message.event === SIGNAL_TIME_EVENT)!.payload as { nowMs: number };
  assert.equal(player.gestureStartedAtMs, originalStart + 200, "new gestures advance by monotonic elapsed time");
  assert.equal(sync.nowMs, player.gestureStartedAtMs, "a browser gets the same clock basis as the gesture");
  assert.equal(sync.nowMs, signalTimestampMs());
  assert.notEqual(sync.nowMs, wallMs, "the wall clock correction introduces no gesture offset");
});
