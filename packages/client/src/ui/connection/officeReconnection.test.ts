import assert from "node:assert/strict";
import test from "node:test";
import { ACCESS_REVOKED_CLOSE_CODE, OFFICE_DELETED_CLOSE_CODE, SERVER_RESTART_CLOSE_CODE, SESSION_REPLACED_CLOSE_CODE, SIGN_IN_CHANGED_CLOSE_CODE, LINE_ANSWER_LIMIT_MS, LINE_ASK_INTERVAL_MS } from "@gammyverse/shared";
import { LINE_TRY_LIMIT_MS } from "./officeLineWatch.ts";
import { ABNORMAL_CLOSE_CODE, CONSENTED_CLOSE_CODE, LINE_DEAD_CLOSE_CODE, WITH_ERROR_CLOSE_CODE, reconnectCloseCode } from "./officeReconnection.ts";
import { installOfficeReconnection, type ReconnectableOfficeRoom } from "./officeSdk.ts";

// Independent expectations from the supplied SDK Room.ts close-code contract.
const SDK_WITH_ERROR_CLOSE_CODE = 4002;
const SDK_RETRY_CLOSE_CODE = 1006;
const SDK_NATIVE_RETRY_CLOSE_CODES = [1001, 1005, 1006, 4010];

const RESERVED_WINDOW_MS = 20_000;
const SDK_RETRY_BACKOFF_MULTIPLIER = 2;
const FIRST_RETRY_COUNT = 1;
const INITIAL_CALL_COUNT = 0;
const TEST_ROOM_ID = "test-office-room";
const TEST_SESSION_ID = "test-session";
const TEST_RECONNECTION_TOKEN = "test-token";
const TEST_CLOSE_REASON = "transport closed";

function createTransportHarness() {
  const closedCodes: number[] = [];
  const reconnectTokens: string[] = [];
  const asked: number[] = [];
  const room: ReconnectableOfficeRoom = {
    ping: () => { asked.push(Date.now()); },
    roomId: TEST_ROOM_ID,
    sessionId: TEST_SESSION_ID,
    connection: {
      events: { onclose: (event) => { closedCodes.push(event.code); }, onmessage: () => undefined },
      close: (code) => { room.connection.events.onclose?.({ code }); },
      reconnect: (options) => { reconnectTokens.push(options.reconnectionToken); },
    },
    reconnection: { enabled: false, maxRetries: INITIAL_CALL_COUNT, delay: INITIAL_CALL_COUNT,
      minDelay: INITIAL_CALL_COUNT, maxDelay: INITIAL_CALL_COUNT, minUptime: INITIAL_CALL_COUNT },
  };
  return { room, asked, closedCodes, reconnectTokens };
}

test("routes WITH_ERROR through SDK retries while a server seat is reserved", () => {
  assert.equal(WITH_ERROR_CLOSE_CODE, SDK_WITH_ERROR_CLOSE_CODE);
  assert.equal(reconnectCloseCode(SDK_WITH_ERROR_CLOSE_CODE), SDK_RETRY_CLOSE_CODE);
  assert.equal(ABNORMAL_CLOSE_CODE, SDK_RETRY_CLOSE_CODE);
});

test("preserves native retry codes and intentional or server-directed leave codes", () => {
  for (const code of [...SDK_NATIVE_RETRY_CLOSE_CODES, CONSENTED_CLOSE_CODE, SERVER_RESTART_CLOSE_CODE, OFFICE_DELETED_CLOSE_CODE,
    SESSION_REPLACED_CLOSE_CODE, ACCESS_REVOKED_CLOSE_CODE, SIGN_IN_CHANGED_CLOSE_CODE]) {
    assert.equal(reconnectCloseCode(code), code);
  }
});

test("adapts the public transport before SDK leave and covers the reserved window", () => {
  const { room, closedCodes } = createTransportHarness();
  const dispose = installOfficeReconnection(room);
  room.connection.events.onclose?.({ code: SDK_WITH_ERROR_CLOSE_CODE, reason: TEST_CLOSE_REASON });
  assert.deepEqual(closedCodes, [SDK_RETRY_CLOSE_CODE]);
  assert.equal(room.reconnection.enabled, true);
  const settings = room.reconnection;
  let elapsedMs = INITIAL_CALL_COUNT;
  for (let attempt = FIRST_RETRY_COUNT; attempt <= settings.maxRetries; attempt += FIRST_RETRY_COUNT) {
    elapsedMs += Math.min(settings.maxDelay, Math.max(settings.minDelay, SDK_RETRY_BACKOFF_MULTIPLIER ** attempt * settings.delay));
  }
  assert.ok(elapsedMs >= RESERVED_WINDOW_MS);
  dispose();
});

test("office exit stops queued retries while retaining transport close cleanup", () => {
  const { room, closedCodes, reconnectTokens } = createTransportHarness();
  const dispose = installOfficeReconnection(room);
  room.connection.reconnect({ reconnectionToken: TEST_RECONNECTION_TOKEN });
  assert.deepEqual(reconnectTokens, [TEST_RECONNECTION_TOKEN]);
  dispose();
  room.connection.reconnect({ reconnectionToken: TEST_RECONNECTION_TOKEN });
  assert.equal(reconnectTokens.length, FIRST_RETRY_COUNT);
  room.connection.events.onclose?.({ code: SDK_WITH_ERROR_CLOSE_CODE });
  assert.deepEqual(closedCodes, [CONSENTED_CLOSE_CODE]);
  assert.equal(room.reconnection.enabled, false);
});

test("a line that stops answering is closed, and a try that gets no answer is given up for the next one", (context) => {
  context.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const pass = (ms: number) => { for (let at = 0; at < ms; at += 500) context.mock.timers.tick(500); };
  const { room, asked, closedCodes } = createTransportHarness();
  let renewed = 0;
  const dispose = installOfficeReconnection(room, async () => { renewed += 1; }), answer = () => room.connection.events.onmessage?.({} as MessageEvent);
  for (let waitedMs = 0; waitedMs < 60_000; waitedMs += 500) { context.mock.timers.tick(500); answer(); }
  assert.deepEqual(closedCodes, [], "an idle office that answers stays open");
  assert.ok(asked.length >= 25);
  pass(LINE_ASK_INTERVAL_MS + LINE_ANSWER_LIMIT_MS + 500);
  assert.deepEqual(closedCodes, [LINE_DEAD_CLOSE_CODE]);
  assert.equal(renewed, 1, "the HTTP lines of the page are as dead as this one");
  room.connection.reconnect({ reconnectionToken: TEST_RECONNECTION_TOKEN });
  pass(LINE_TRY_LIMIT_MS);
  assert.deepEqual(closedCodes, [LINE_DEAD_CLOSE_CODE, LINE_DEAD_CLOSE_CODE], "the try has an end of its own");
  room.connection.reconnect({ reconnectionToken: TEST_RECONNECTION_TOKEN });
  answer();
  pass(LINE_TRY_LIMIT_MS);
  assert.equal(closedCodes.length, 2, "an answer makes it a line again");
  dispose();
  pass(60_000);
  assert.equal(closedCodes.length, 2, "nothing is watched after leaving");
});

test("a closed line is not asked and not closed again, and after leaving nothing on the page asks", (context) => {
  context.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const pass = (ms: number) => { for (let at = 0; at < ms; at += 500) context.mock.timers.tick(500); };
  const page = Object.assign(new EventTarget(), { document: Object.assign(new EventTarget(), { visibilityState: "visible" }) });
  const before = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", { value: page, configurable: true });
  try {
    const { room, asked, closedCodes } = createTransportHarness(), dispose = installOfficeReconnection(room, async () => undefined);
    room.connection.events.onclose?.({ code: ABNORMAL_CLOSE_CODE });
    pass(60_000);
    page.dispatchEvent(new Event("online"));
    assert.deepEqual([asked.length, closedCodes], [0, [ABNORMAL_CLOSE_CODE]]);
    room.connection.reconnect({ reconnectionToken: TEST_RECONNECTION_TOKEN });
    room.connection.events.onmessage?.({} as MessageEvent);
    page.dispatchEvent(new Event("online"));
    assert.equal(asked.length, 1, "the new line is asked");
    dispose();
    const listeners: string[] = [];
    for (const target of [page, page.document]) context.mock.method(target, "removeEventListener", (event: string) => { listeners.push(event); });
    installOfficeReconnection(createTransportHarness().room, async () => undefined)();
    assert.deepEqual(listeners.sort(), ["online", "pageshow", "visibilitychange"], "leaving takes the listeners off the page");
  } finally { if (before) Object.defineProperty(globalThis, "window", before); else Reflect.deleteProperty(globalThis, "window"); }
});
