import assert from "node:assert/strict";
import test from "node:test";
import { OfficeState, PlayerState } from "@gammyverse/shared";
import { CONSENTED_CLOSE_CODE } from "./officeReconnection";
import { officeConnection } from "./officeSdk";

function signal<Args extends unknown[]>() {
  const callbacks = new Set<(...args: Args) => void>();
  return Object.assign((callback: (...args: Args) => void) => { callbacks.add(callback); }, {
    remove: (callback: (...args: Args) => void) => { callbacks.delete(callback); },
    invoke: (...args: Args) => { for (const callback of callbacks) callback(...args); },
  });
}
function harness() {
  const messages = new Map<string, Set<(payload: unknown) => void>>();
  const sent: unknown[][] = [];
  let leaves = 0;
  const room: Parameters<typeof officeConnection>[0] = {
    roomId: "office-room", sessionId: "person", state: new OfficeState(),
    connection: { isOpen: true, events: {}, reconnect: () => {}, close: () => {} },
    reconnection: { enabled: false, maxRetries: 0, delay: 0, minDelay: 0, maxDelay: 0, minUptime: 0 },
    ping: () => {},
    send: (...args) => { sent.push(args); },
    onMessage: <Payload>(event: string, callback: (payload: Payload) => void) => {
      const callbacks = messages.get(event) ?? new Set();
      const receive = (payload: unknown) => callback(payload as Payload);
      callbacks.add(receive); messages.set(event, callbacks);
      return () => { callbacks.delete(receive); };
    },
    onStateChange: signal<[OfficeState]>(), onDrop: signal<[number, string?]>(),
    onReconnect: signal<[]>(), onLeave: signal<[number, string?]>(), onError: signal<[number, string?]>(),
    leave: async () => { leaves += 1; return CONSENTED_CLOSE_CODE; },
  };
  return { room, sent, leaves: () => leaves, message: (event: string, payload: unknown) => messages.get(event)?.forEach(callback => callback(payload)) };
}

test("a room has one connection with live identity, state, people and open status", () => {
  const h = harness(), connection = officeConnection(h.room);
  assert.equal(officeConnection(h.room), connection);
  assert.notEqual(officeConnection(harness().room), connection);
  assert.equal(connection.roomId, "office-room");
  assert.equal(connection.sessionId, "person");
  assert.equal(connection.state, h.room.state);
  const person = new PlayerState();
  h.room.state.players.set("other", person);
  assert.equal(connection.people.get("other"), person);
  h.room.sessionId = "returned-person";
  h.room.connection.isOpen = false;
  assert.equal(connection.sessionId, "returned-person");
  assert.equal(connection.isOpen, false);
  assert.equal(officeConnection(h.room), connection);
});

test("messages keep their payload and message listeners unsubscribe", () => {
  const h = harness(), connection = officeConnection(h.room), received: unknown[] = [], payload = { x: 1, z: 0 };
  connection.send("move", payload);
  connection.send("request-spatial-state");
  assert.deepEqual(h.sent, [["move", payload], ["request-spatial-state", undefined]]);
  assert.equal(h.sent[0][1], payload);
  const stop = connection.onMessage("result", value => received.push(value));
  h.message("result", payload);
  stop(); stop();
  h.message("result", "late");
  assert.deepEqual(received, [payload]);
});

test("state, drop, return, leave and error listeners preserve arguments and unsubscribe separately", () => {
  const h = harness(), connection = officeConnection(h.room), seen: unknown[][] = [];
  const emit = <Args extends unknown[]>(source: unknown, ...args: Args) => (source as { invoke(...args: Args): void }).invoke(...args);
  const stops = [
    connection.onStateChange(state => seen.push(["state", state])),
    connection.onDrop((code, reason) => seen.push(["drop", code, reason])),
    connection.onReconnect(() => seen.push(["return"])),
    connection.onLeave((code, reason) => seen.push(["leave", code, reason])),
    connection.onError((code, message) => seen.push(["error", code, message])),
  ];
  const deliver = () => {
    emit(h.room.onStateChange, h.room.state); emit(h.room.onDrop, 4002, "broken");
    emit(h.room.onReconnect); emit(h.room.onLeave, 4000, "left"); emit(h.room.onError, 4001, "error");
  };
  deliver();
  assert.deepEqual(seen, [["state", h.room.state], ["drop", 4002, "broken"], ["return"], ["leave", 4000, "left"], ["error", 4001, "error"]]);
  stops.forEach(stop => { stop(); stop(); });
  deliver();
  assert.equal(seen.length, 5);
});

test("leave and effect cleanup preserve open versus closed line behavior", async () => {
  const h = harness(), connection = officeConnection(h.room), closed: number[] = [];
  connection.onLeave(code => closed.push(code));
  assert.equal(await connection.leave(), CONSENTED_CLOSE_CODE);
  connection.close();
  assert.equal(h.leaves(), 2);
  assert.deepEqual(closed, []);
  h.room.connection.isOpen = false;
  connection.close();
  assert.equal(h.leaves(), 2);
  assert.deepEqual(closed, [CONSENTED_CLOSE_CODE]);
});

test("the connection installs and disposes the same reconnection policy", () => {
  const h = harness(), connection = officeConnection(h.room), stop = connection.watchConnection();
  assert.equal(h.room.reconnection.enabled, true);
  assert.equal(h.room.reconnection.maxRetries, 9);
  stop();
  assert.equal(h.room.reconnection.enabled, false);
});
