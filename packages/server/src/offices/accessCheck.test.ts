import assert from "node:assert/strict";
import test, { mock, type TestContext } from "node:test";
import { ACCESS_CHECK_INTERVAL_MS, ACCESS_CHECK_STEP_MS, AccessCheck, RECONNECT_CHECK_LIMIT_MS, UNCHECKED_RIGHTS_LIMIT_MS, type PersonInside } from "./accessCheck.js";

const ANN: PersonInside = { sessionId: "s-ann", username: "ann", token: "t-ann", role: "admin" };
const BOB: PersonInside = { sessionId: "s-bob", username: "bob", token: "t-bob", role: "user" };
type Answer = "yes" | "no" | "error" | "silent";
function fixture(context: TestContext) {
  mock.method(console, "error", () => {});
  context.after(() => mock.restoreAll());
  const f = { nowMs: 1_000, answer: "yes" as Answer, dbRole: "admin", people: [ANN, BOB], roles: new Map([["s-ann", "admin"], ["s-bob", "user"]]), reads: 0, rechecked: [] as string[], ended: [] as string[] };
  const reply = async <Value>(value: Value): Promise<Value> => {
    if (f.answer === "error") throw new Error("connection refused");
    if (f.answer === "silent") return new Promise<Value>(() => {});
    return value;
  };
  const check = new AccessCheck({
    officeId: () => "office", people: () => f.people, now: () => f.nowMs,
    readRoles: () => { f.reads += 1; return reply(f.roles); },
    recheck: async username => { f.rechecked.push(username); }, end: sessionId => { f.ended.push(sessionId); },
  });
  const queries = { account: () => reply(f.answer === "no" ? null : { username: "ann", role: "user" }), officeRole: () => reply(f.dbRole) };
  const back = (sessionId = ANN.sessionId, username = ANN.username, token = ANN.token) => check.reconnect(sessionId, username, token, queries as never);
  return Object.assign(f, { check, back });
}

test("while the database refuses, somebody who was inside comes back with the rights the room knew", async context => {
  const f = fixture(context);
  f.check.good(ANN.sessionId, f.nowMs);
  f.answer = "error";
  f.dbRole = "owner";
  f.nowMs += UNCHECKED_RIGHTS_LIMIT_MS - 1;
  const access = await f.back();
  assert.deepEqual([access.accountActive, access.officeMember, access.officeRole, access.unchecked], [true, true, "admin", true]);
});

test("without an answer the person waits 3 s, not for ever", async context => {
  const f = fixture(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  f.check.good(ANN.sessionId, f.nowMs);
  f.answer = "silent";
  const access = f.back();
  context.mock.timers.tick(RECONNECT_CHECK_LIMIT_MS);
  assert.equal((await access).unchecked, true);
});

test("no rights without a good check in the last 60 s, for a stranger, or with another sign-in", async context => {
  const f = fixture(context);
  f.answer = "error";
  assert.equal((await f.back()).officeMember, false, "never checked");
  f.check.good(ANN.sessionId, f.nowMs);
  assert.equal((await f.back(ANN.sessionId, ANN.username, "another token")).officeMember, false);
  assert.equal((await f.back(ANN.sessionId, "bob")).officeMember, false);
  assert.equal((await f.back("s-new")).officeMember, false, "no new person");
  f.nowMs += UNCHECKED_RIGHTS_LIMIT_MS;
  assert.equal((await f.back()).officeMember, false, "60 s are over");
});

test("a real no counts at once, whatever the room knew", async context => {
  const f = fixture(context);
  f.check.good(ANN.sessionId, f.nowMs);
  f.answer = "no";
  const access = await f.back();
  assert.deepEqual([access.accountActive, access.officeMember, access.unchecked], [false, false, undefined]);
});

test("without an answer every visit ends 60 s after the last good check, also with a line that never broke; an answer in time keeps it", async context => {
  const f = fixture(context);
  f.check.good(ANN.sessionId, f.nowMs); f.check.good(BOB.sessionId, f.nowMs);
  f.answer = "error";
  await f.back();
  f.nowMs += UNCHECKED_RIGHTS_LIMIT_MS - ACCESS_CHECK_STEP_MS;
  await f.check.step();
  assert.deepEqual(f.ended, []);
  f.nowMs += ACCESS_CHECK_STEP_MS;
  await f.check.step();
  await f.check.step();
  assert.deepEqual(f.ended, [ANN.sessionId, BOB.sessionId], "each once");
  const g = fixture(context);
  g.check.good(ANN.sessionId, g.nowMs); g.check.good(BOB.sessionId, g.nowMs);
  g.answer = "error";
  await g.back();
  g.answer = "yes";
  await g.check.step();
  g.nowMs += UNCHECKED_RIGHTS_LIMIT_MS - 1;
  g.answer = "error";
  await g.check.step();
  assert.deepEqual(g.ended, []);
});

test("one query for all every 15 s, every 3 s after a failure, and a single check for everybody whose answer differs", async context => {
  const f = fixture(context);
  await f.check.step();
  await f.check.step();
  assert.equal(f.reads, 1);
  f.nowMs += ACCESS_CHECK_INTERVAL_MS;
  f.roles = new Map([["s-ann", "user"]]);
  await f.check.step();
  assert.deepEqual(f.rechecked, ["ann", "bob"], "a changed role and a missing person");
  f.nowMs += ACCESS_CHECK_INTERVAL_MS;
  f.answer = "error";
  await f.check.step();
  await f.check.step();
  assert.equal(f.reads, 4, "after a failure it does not wait 15 s");
});

/** An answer of the database that comes when the test says so. */
function later<Value>() { let answer!: (value: Value) => void; const reply = new Promise<Value>(resolve => { answer = resolve; }); return { reply, answer }; }
const settled = () => new Promise<void>(resolve => setImmediate(resolve));

test("the 60 s begin with the question, not with a late answer", async context => {
  for (const ask of ["all", "back"] as const) {
    const f = fixture(context), slow = later<Map<string, string>>(), slowRole = later<string>();
    f.people = [ANN];
    const check = new AccessCheck({ officeId: () => "office", people: () => f.people, now: () => f.nowMs, readRoles: () => slow.reply, recheck: async () => {}, end: sessionId => { f.ended.push(sessionId); } });
    const asked = ask === "all" ? check.step() : check.reconnect(ANN.sessionId, ANN.username, ANN.token, { account: async () => ({ username: "ann", role: "user" }), officeRole: () => slowRole.reply } as never);
    f.nowMs += 2_900;
    slow.answer(f.roles); slowRole.answer("admin");
    await asked;
    f.nowMs += UNCHECKED_RIGHTS_LIMIT_MS - 2_900;
    const refused = { account: async () => { throw new Error("connection refused"); }, officeRole: async () => null };
    assert.equal((await check.reconnect(ANN.sessionId, ANN.username, ANN.token, refused as never)).officeMember, false, ask);
  }
});

test("somebody who leaves while the question is on its way is not remembered as checked", async context => {
  for (const ask of ["all", "back"] as const) {
    const f = fixture(context), slow = later<Map<string, string>>(), slowRole = later<string>();
    const check = new AccessCheck({ officeId: () => "office", people: () => f.people, now: () => f.nowMs, readRoles: () => slow.reply, recheck: async username => { f.rechecked.push(username); }, end: () => {} });
    const asked = ask === "all" ? check.step() : check.reconnect(ANN.sessionId, ANN.username, ANN.token, { account: async () => ({ username: "ann", role: "user" }), officeRole: () => slowRole.reply } as never);
    f.people = [];
    check.forget(ANN.sessionId); check.forget(BOB.sessionId);
    slow.answer(new Map([["s-ann", "admin"]])); slowRole.answer("admin");
    await asked;
    assert.equal(check.rememberedCount, 0, ask);
    assert.deepEqual(f.rechecked, [], "nobody is left to ask about");
  }
});

test("a no that comes after the 3 s still counts as soon as it arrives, and a late yes is a good check", async context => {
  for (const [role, rechecked] of [[null, ["ann"]], ["user", ["ann"]], ["admin", []]] as const) {
    const f = fixture(context), slowRole = later<string | null>();
    context.mock.timers.enable({ apis: ["setTimeout"] });
    f.check.good(ANN.sessionId, f.nowMs);
    f.nowMs += 30_000;
    const back = f.check.reconnect(ANN.sessionId, ANN.username, ANN.token, { account: async () => ({ username: "ann", role: "user" }), officeRole: () => slowRole.reply } as never);
    context.mock.timers.tick(RECONNECT_CHECK_LIMIT_MS);
    assert.equal((await back).unchecked, true);
    assert.deepEqual(f.rechecked, []);
    slowRole.answer(role);
    await settled();
    assert.deepEqual(f.rechecked, rechecked);
    context.mock.timers.reset();
    f.nowMs += 45_000;
    f.answer = "error";
    assert.equal((await f.back()).officeMember, role === "admin", "75 s after the first check, 45 s after the late answer");
  }
});
