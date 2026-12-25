import assert from "node:assert/strict";
import test from "node:test";
import type { HttpRequest, HttpResponse } from "../http/middleware.js";
import { VOICE_PROBLEM_WINDOW_MS } from "../infra/voiceProblems.js";
import { voiceProblemEndpoint } from "./voiceProblemEndpoint.js";

const report = { reason: "blocked", way: null, browser: "chrome" };
function office() {
  const stored: unknown[] = [], logged: unknown[] = []; let nowMs = 0, works = true;
  const handler = voiceProblemEndpoint({
    session: async request => request.header("cookie") ? { username: request.header("cookie") } as never : null,
    store: async (value, first) => { if (!works) throw new Error("no database"); stored.push({ ...value, first }); }, log: fields => { logged.push(fields); }, now: () => nowMs,
  });
  return {
    stored, logged, storing: (now: boolean) => { works = now; }, later: (ms: number) => { nowMs += ms; },
    async send(username: string | null, body: unknown = report) {
      let status = 200; const response = { status(code: number) { status = code; return response; }, json() {}, sendStatus(code: number) { status = code; } };
      await handler({ body, header: () => username ?? undefined } as unknown as HttpRequest, response as unknown as HttpResponse);
      return status;
    },
  };
}

test("a report is stored and logged without saying who sent it", async () => {
  const o = office();
  assert.equal(await o.send("anna"), 204);
  assert.deepEqual(o.stored, [{ ...report, first: true }]); assert.deepEqual(o.logged, [report]);
  assert.doesNotMatch(JSON.stringify([o.stored, o.logged]), /anna/);
});

test("a person counts once a day, and every reason once", async () => {
  const o = office();
  await o.send("anna"); await o.send("anna"); await o.send("anna", { ...report, reason: "no-sound" }); await o.send("ben");
  assert.deepEqual(o.stored.map(value => (value as { first: boolean }).first), [true, false, true]);
  o.later(VOICE_PROBLEM_WINDOW_MS); await o.send("anna");
  assert.equal(o.stored.length, 4); assert.equal((o.stored[3] as { first: boolean }).first, true);
});

test("strangers, wrong contents and floods are refused", async () => {
  const o = office();
  assert.equal(await o.send(null), 401); assert.equal(await o.send("anna", { ...report, address: "10.0.0.1" }), 400);
  const answers = []; for (let time = 0; time < 8; time++) answers.push(await o.send("anna"));
  assert.equal(answers.at(-1), 429); assert.equal(o.stored.length, 1);
});

test("a report that could not be stored counts when it comes again, and the person still counts once", async () => {
  const o = office(); o.storing(false); assert.equal(await o.send("anna"), 503); assert.deepEqual(o.stored, []);
  o.storing(true); assert.equal(await o.send("anna"), 204); await o.send("anna"); await o.send("anna", { ...report, reason: "no-sound" });
  assert.deepEqual(o.stored.map(value => (value as { first: boolean }).first), [true, false]);
});
