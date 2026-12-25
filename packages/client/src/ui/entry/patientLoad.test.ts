import assert from "node:assert/strict";
import { mock, test, type TestContext } from "node:test";
import { PatientLoad, RETRY_AFTER_MS, SLOW_AFTER_MS } from "./patientLoad";
import { PLAIN_WORDS, REQUEST_LIMIT_MS } from "./plainRequest";

const settle = async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); };
const badGateway = () => Promise.reject(new SyntaxError("Unexpected token '<', \"<html>\" is not valid JSON"));
function patient(t: TestContext, answers: (() => Promise<string>)[]) {
  mock.timers.enable({ apis: ["setTimeout"] });
  const done: string[] = [];
  let tries = 0;
  const load = new PatientLoad<string>({ failure: "Could not load.", random: () => 0, onDone: (value) => done.push(value), load: () => answers[Math.min(tries++, answers.length - 1)]!() });
  t.after(() => { load.stop(); mock.timers.reset(); });
  const pass = async (ms: number) => { mock.timers.tick(ms); await settle(); };
  return { load, done, pass, tries: () => tries };
}

test("a server that restarts and comes back leads on without a press", async (t) => {
  const p = patient(t, [badGateway, badGateway, async () => "mia"]);
  p.load.start(); await settle();
  assert.deepEqual(p.load.read(), { phase: "trouble", text: PLAIN_WORDS.away, trying: false });
  await p.pass(RETRY_AFTER_MS[0]!);
  assert.deepEqual([p.tries(), p.done], [2, []]);
  await p.pass(RETRY_AFTER_MS[1]! - 1);
  assert.equal(p.tries(), 2, "the second wait is longer");
  await p.pass(1);
  assert.deepEqual([p.load.read(), p.done], [{ phase: "done" }, ["mia"]]);
});

test("an answer that never comes is called slow after 5 seconds and has a way out after 15", async (t) => {
  assert.deepEqual([SLOW_AFTER_MS, REQUEST_LIMIT_MS], [5_000, 15_000]);
  const p = patient(t, [() => new Promise<string>(() => {})]);
  p.load.start();
  await p.pass(SLOW_AFTER_MS - 1);
  assert.deepEqual(p.load.read(), { phase: "loading", slow: false });
  await p.pass(1);
  assert.deepEqual(p.load.read(), { phase: "loading", slow: true });
  await p.pass(REQUEST_LIMIT_MS - SLOW_AFTER_MS);
  assert.deepEqual(p.load.read(), { phase: "trouble", text: PLAIN_WORDS.away, trying: false });
  p.load.tryNow();
  assert.deepEqual([p.tries(), p.load.read().phase], [2, "trouble"], "the button stays while it tries");
  p.load.tryNow();
  assert.equal(p.tries(), 2, "pressing twice does not start a second request");
});

test("it keeps trying, and a page that was left stays quiet", async (t) => {
  const p = patient(t, [badGateway]);
  p.load.start(); await settle();
  for (const wait of [...RETRY_AFTER_MS, RETRY_AFTER_MS.at(-1)!, RETRY_AFTER_MS.at(-1)!]) await p.pass(wait);
  assert.equal(p.tries(), 6);
  p.load.stop();
  await p.pass(60_000);
  assert.equal(p.tries(), 6);
});

test("a fault of the page itself is reported and leaves a button, not a page that waits for ever", async (t) => {
  mock.timers.enable({ apis: ["setTimeout"] });
  const fault = new TypeError("offices is undefined"), reported: unknown[] = [];
  let broken = true;
  const load = new PatientLoad<string>({ failure: "Could not load.", random: () => 0, load: async () => "mia", onDone: () => { if (broken) throw fault; }, reportFault: (cause) => reported.push(cause) });
  t.after(() => { load.stop(); mock.timers.reset(); });
  load.start(); await settle();
  assert.deepEqual([load.read(), reported], [{ phase: "trouble", text: "Could not load.", trying: false }, [fault]]);
  broken = false; load.tryNow(); await settle();
  assert.deepEqual(load.read(), { phase: "done" });
});
