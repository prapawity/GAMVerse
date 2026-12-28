import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import {
  OFFICE_FIELDS, DETAIL_FIELDS, OFFICE_CLOSE, OFFICE_RETURN_EXPIRED_CLOSE_CODE,
  decodeClientFrame, encodeServerFrame, type ServerFrame, type StateFrame, type OfficePerson,
} from "@gammyverse/shared/officeProtocol";
import { joinOfficeSocket, type OfficeSocketPort } from "./officeSocket";
import { officeLineEnded, OfficeRejoin } from "./officeRejoin";

const options = { officeId: "11111111-1111-4111-8111-111111111111", tab: "browser_tab" };
class Socket implements OfficeSocketPort {
  binaryType = ""; readyState = 0; bufferedAmount = 0;
  onopen: OfficeSocketPort["onopen"] = null;
  onmessage: OfficeSocketPort["onmessage"] = null;
  onclose: OfficeSocketPort["onclose"] = null;
  onerror: OfficeSocketPort["onerror"] = null;
  sent: Uint8Array[] = [];
  closeCodes: number[] = [];
  send(bytes: Uint8Array) { this.sent.push(bytes); }
  open() { this.readyState = 1; this.onopen?.({}); }
  receive(frame: ServerFrame) { this.onmessage?.({ data: encodeServerFrame(frame) }); }
  close(code = 1000, reason = "") {
    this.closeCodes.push(code); this.readyState = 3; this.onclose?.({ code, reason });
  }
}
function full(): StateFrame {
  const fields = Object.fromEntries(Object.entries(OFFICE_FIELDS).map(([name, type]) =>
    [name, type === "str" ? "" : type === "bool" ? false : 0])) as OfficePerson;
  Object.assign(fields, { username: "alice", presence: "online", hasDetailedPosition: true });
  return { type: "full", changes: [{ op: "add", slot: 0, sessionId: "person", fields }], spotlight: { epoch: "epoch", usernames: [] } };
}
function harness(t: TestContext) {
  const sockets: Socket[] = [], urls: string[] = [];
  const joining = joinOfficeSocket("https://office.example", options, {
    socket(url) { urls.push(url); const socket = new Socket(); sockets.push(socket); return socket; },
    renewHttpLines: async () => {},
  });
  t.after(async () => { try { (await joining).close(); } catch { /* Refusal already disposed the line. */ } });
  const socket = sockets[0]!;
  function welcome(line = socket, ticket = "ticket") {
    line.open(); line.receive({ type: "joined", roomId: "room", sessionId: "person", ticket }); line.receive(full());
  }
  return { joining, socket, sockets, urls, welcome };
}

test("native join keeps the cookie out of frames and preserves live state and listener cleanup", async t => {
  const h = harness(t); h.welcome();
  const line = await h.joining;
  assert.deepEqual(h.urls, ["wss://office.example/office-socket"]);
  assert.deepEqual(decodeClientFrame(h.socket.sent[0]!), { type: "join", options });
  assert.equal(line.roomId, "room"); assert.equal(line.sessionId, "person");
  assert.equal(line.people.get("person")?.username, "alice");
  assert.equal(line.people, line.state.players); assert.equal(line.isOpen, true);
  const changes: unknown[] = [], person = line.people.get("person");
  const stop = line.onStateChange(state => changes.push(state));
  h.socket.receive({ type: "patch", changes: [{ op: "update", slot: 0, fields: { x: 1 } }] });
  assert.equal(line.people.get("person"), person); assert.equal(person?.x, 1);
  assert.deepEqual(changes, [line.state]); stop(); stop();
  h.socket.receive({ type: "patch", changes: [{ op: "update", slot: 0, fields: { x: 2 } }] });
  assert.equal(changes.length, 1);
  line.send("request-spatial-state");
  assert.deepEqual(decodeClientFrame(h.socket.sent[1]!), { type: "event", event: "request-spatial-state", payload: null });
});

test("messages before full state reach subscribers once", async t => {
  const h = harness(t); h.socket.open();
  h.socket.receive({ type: "joined", roomId: "room", sessionId: "person", ticket: "ticket" });
  h.socket.receive({ type: "event", event: "server-version", payload: { version: "1.2.1" } });
  h.socket.receive(full());
  const line = await h.joining, received: unknown[] = [];
  const stop = line.onMessage("server-version", payload => received.push(payload));
  await Promise.resolve(); assert.deepEqual(received, [{ version: "1.2.1" }]); stop();
  h.socket.receive({ type: "event", event: "server-version", payload: { version: "1.2.2" } });
  assert.equal(received.length, 1);
});

test("drop and return preserve identity, subscriptions and state while rotating the ticket", async t => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const h = harness(t); h.welcome();
  const line = await h.joining, state = line.state, seen: unknown[] = [];
  line.watchConnection(); line.onDrop(code => seen.push(code)); line.onReconnect(() => seen.push("return"));
  h.socket.close(1006); assert.equal(line.isOpen, false); t.mock.timers.tick(250);
  const returning = h.sockets[1]!; h.welcome(returning, "next_ticket");
  assert.deepEqual(decodeClientFrame(returning.sent[0]!), { type: "return", roomId: "room", sessionId: "person", ticket: "ticket" });
  assert.equal(line.sessionId, "person"); assert.equal(line.roomId, "room");
  assert.equal(line.state, state); assert.deepEqual(seen, [1006, "return"]);
  returning.close(1006); t.mock.timers.tick(250); h.sockets[2]!.open();
  assert.deepEqual(decodeClientFrame(h.sockets[2]!.sent[0]!), { type: "return", roomId: "room", sessionId: "person", ticket: "next_ticket" });
});

test("only the latest ten actions wait for the same seat's full return state, in order", async t => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const h = harness(t); h.welcome();
  const line = await h.joining; line.watchConnection(); h.socket.close(1006);
  const chat = (n: number) => ({ scope: "office", text: String(n) });
  for (let n = 0; n < 11; n++) line.send("chat", chat(n));
  t.mock.timers.tick(250);
  const socket = h.sockets[1]!; socket.open();
  socket.receive({ type: "joined", roomId: "room", sessionId: "person", ticket: "new" });
  line.send("chat", chat(11));
  assert.equal(line.isOpen, false); assert.equal(socket.sent.length, 1);
  socket.receive(full());
  assert.deepEqual(socket.sent.slice(1).map(decodeClientFrame), Array.from({ length: 10 },
    (_, i) => ({ type: "event", event: "chat", payload: chat(i + 2) })));
});

test("a stale return starts a fresh join at once without another return attempt", async t => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const h = harness(t); h.welcome(); const line = await h.joining, codes: number[] = [];
  line.watchConnection(); let joins = 0;
  const rejoin = new OfficeRejoin(() => { joins++; }, () => 0);
  rejoin.openFor(options.officeId); rejoin.joined();
  line.onLeave(code => { codes.push(code); officeLineEnded(rejoin, code, undefined, end => { rejoin.ended(end); }); });
  h.socket.close(1006); t.mock.timers.tick(250); h.sockets[1]!.open();
  h.sockets[1]!.receive({ type: "refused", code: 410, message: "This session can no longer return." });
  assert.deepEqual(codes, [OFFICE_RETURN_EXPIRED_CLOSE_CODE]); t.mock.timers.tick(0);
  assert.equal(joins, 1); assert.equal(rejoin.options.comeback, true);
  t.mock.timers.tick(30_000); assert.equal(h.sockets.length, 2);
});

test("return cannot replace room identity", async t => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const h = harness(t); h.welcome(); const line = await h.joining, codes: number[] = [];
  line.watchConnection(); line.onLeave(code => codes.push(code)); h.socket.close(1006);
  t.mock.timers.tick(250); h.sockets[1]!.open();
  h.sockets[1]!.receive({ type: "joined", roomId: "another_room", sessionId: "person", ticket: "next_ticket" });
  assert.deepEqual(codes, [OFFICE_CLOSE.error]); assert.equal(line.roomId, "room");
});

test("server decisions leave immediately and explicit close cancels pending returns", async t => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  for (const code of [OFFICE_CLOSE.restart, OFFICE_CLOSE.replaced, OFFICE_CLOSE.revoked, OFFICE_CLOSE.signInChanged]) {
    const h = harness(t); h.welcome(); const line = await h.joining, codes: number[] = [];
    line.watchConnection(); line.onLeave(code => codes.push(code)); h.socket.close(code);
    assert.deepEqual(codes, [code]); t.mock.timers.tick(30_000); assert.equal(h.sockets.length, 1);
  }
  const h = harness(t); h.welcome(); const line = await h.joining;
  line.watchConnection(); h.socket.close(1006); line.close();
  t.mock.timers.tick(30_000); assert.equal(h.sockets.length, 1);
});

test("bounded send buffer drops the line before another frame is sent", async t => {
  const h = harness(t); h.welcome(); const line = await h.joining;
  line.watchConnection(); h.socket.bufferedAmount = 64 * 1024; line.send("request-spatial-state");
  assert.equal(h.socket.sent.length, 1); assert.equal(line.isOpen, false); line.close();
});

test("hidden details are erased and malformed frames cannot escape the connection handler", async t => {
  const h = harness(t); h.welcome(); const line = await h.joining;
  h.socket.receive({ type: "patch", changes: [{ op: "update", slot: 0, fields: { hasDetailedPosition: false } }] });
  assert.equal(line.people.get("person")?.hasDetailedPosition, false);
  for (const field of DETAIL_FIELDS) assert.equal(line.people.get("person")?.[field], 0);
  const codes: number[] = []; line.onLeave(code => codes.push(code));
  assert.doesNotThrow(() => h.socket.onmessage?.({ data: new Uint8Array([255, 0]) }));
  assert.deepEqual(codes, [OFFICE_CLOSE.error]);
});


test("a silent socket gives up soon enough for the old line to join within the page deadline", async t => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const h = harness(t);
  const refused = assert.rejects(h.joining, { code: OFFICE_CLOSE.dead });
  h.socket.open();
  t.mock.timers.tick(6_000);
  await refused;
  assert.equal(h.socket.closeCodes[0], OFFICE_CLOSE.consented);
});
