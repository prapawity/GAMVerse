import assert from "node:assert/strict";
import test, { mock } from "node:test";
import type { Client } from "@colyseus/core";
import { APP_VERSION, MAP_REVISION_EVENT, SERVER_VERSION_EVENT, SIGNAL_TIME_EVENT, isMapRevision, isSignalTime } from "@gammyverse/shared";
import { OfficeRoom } from "./OfficeRoom.js";

type Handler = (client: Client, payload?: unknown) => unknown;
const map = (name: string) => ({ version: 1, layout: { version: 1, props: [], walls: [], doors: [], zones: [{ id: "room", kind: "meeting", name, x: 5, z: 5, width: 4, depth: 4, color: "#ffffff" }] } });

test("a person who comes back learns the map revision, and gets the map only after asking for it", async () => {
  const handlers = new Map<string, Handler>();
  const room = new OfficeRoom();
  mock.method(console, "info", () => {});
  mock.method(room, "setMetadata", async () => {}); mock.method(room, "setFixedTimestep", () => {}); mock.method(room, "broadcast", () => {});
  mock.method(room, "onMessage", (event: string, handler: Handler) => { handlers.set(event, handler); return () => {}; });
  const sent: { event: string; payload: { revision?: number; version?: string } }[] = [];
  const client = { sessionId: "s1", raw() {}, leave() {}, send: (event: string, payload: never) => { sent.push({ event, payload }); } } as unknown as Client;
  const of = (event: string) => sent.filter(entry => entry.event === event).map(entry => entry.payload);
  try {
    await room.onCreate({ officeId: "12345678-1234-1234-1234-000000000201" });
    room.onJoin(client, {}, { username: "alice", mediaIdentity: "m", characterId: null, officeRole: "user" });
    assert.deepEqual(of(SERVER_VERSION_EVENT), [{ version: APP_VERSION }]);
    const known = of("office-map")[0]!.revision;
    sent.length = 0;
    handlers.get("request-spatial-state")!(client);
    assert.ok(isSignalTime(of(SIGNAL_TIME_EVENT).at(-1)));
    assert.deepEqual(of(MAP_REVISION_EVENT), [{ revision: known }], "nothing was saved meanwhile: the same revision, and no map");
    assert.deepEqual(of("office-map"), []);
    (room as unknown as { applyMapConfig(config: unknown, version: number): void }).applyMapConfig(map("Later"), 2);
    sent.length = 0;
    handlers.get("request-spatial-state")!(client);
    const announced = of(MAP_REVISION_EVENT)[0];
    assert.ok(isMapRevision(announced));
    assert.notEqual(announced.revision, known);
    handlers.get("request-office-map")!(client);
    assert.equal(of("office-map")[0]!.revision, announced.revision);
  } finally { room.onDispose(); room.clock.stop(); mock.restoreAll(); }
});
