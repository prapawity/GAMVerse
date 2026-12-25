import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { LINE_ANSWER_LIMIT_MS, LINE_WAKE_ANSWER_LIMIT_MS, OfficeLineWatch, askWhenPageWakes } from "./officeLineWatch.ts";

const STEP_MS = 500;
function harness(context: TestContext) {
  context.mock.timers.enable({ apis: ["setTimeout"] });
  let nowMs = 0, asked = 0, dead = 0;
  const watch = new OfficeLineWatch({ ask: () => { asked += 1; }, dead: () => { dead += 1; } }, () => nowMs);
  return {
    watch,
    pass: (ms: number, answers = false) => { for (let at = 0; at < ms; at += STEP_MS) { nowMs += STEP_MS; context.mock.timers.tick(STEP_MS); if (answers) watch.heard(); } },
    /** The computer sleeps: the clock goes on, the timers do not. */
    sleep: (ms: number) => { nowMs += ms; },
    get asked() { return asked; }, get dead() { return dead; },
  };
}

test("an office where nobody moves stays open as long as it answers", context => {
  const line = harness(context);
  line.watch.open();
  line.pass(120_000, true);
  assert.equal(line.dead, 0);
  assert.ok(line.asked >= 50);
});

test("a dead line is noticed within 10 s, and a pause of 6 s is not a dead line", context => {
  const line = harness(context);
  line.watch.open();
  line.pass(4_000, true);
  line.pass(6_000);
  line.watch.heard();
  assert.equal(line.dead, 0);
  line.pass(10_000);
  assert.equal(line.dead, 1);
  line.pass(30_000);
  assert.equal(line.dead, 1, "it is said once");
});

test("after sleep the answers that wait are heard first; without one the line is dead after a few seconds", context => {
  const alive = harness(context);
  alive.watch.open();
  alive.pass(1_000);
  alive.sleep(60_000);
  alive.pass(STEP_MS);
  assert.equal(alive.dead, 0, "the page had no chance to hear the answer");
  alive.watch.heard();
  alive.pass(5_000, true);
  assert.equal(alive.dead, 0);
  alive.sleep(60_000);
  alive.pass(STEP_MS);
  alive.pass(LINE_WAKE_ANSWER_LIMIT_MS);
  assert.equal(alive.dead, 1);
});

test("a hidden tab whose timers run once a minute keeps a good line and finds a dead one, without ever getting faster timers", context => {
  for (const everyMs of [60_000, 2_100]) {
    const line = harness(context), slowStep = (answers: boolean) => { line.sleep(everyMs - STEP_MS); line.pass(STEP_MS); if (answers) line.watch.heard(); };
    line.watch.open();
    for (let count = 0; count < 20; count += 1) slowStep(true);
    assert.equal(line.dead, 0);
    let deadAfter = 0;
    while (line.dead === 0 && deadAfter < 60) { slowStep(false); deadAfter += 1; }
    // Asked, waited for with a last chance after the limit, dead.
    assert.ok(deadAfter * everyMs <= Math.max(3 * everyMs, 15_000), `dead after ${deadAfter} steps of ${everyMs} ms`);
    context.mock.timers.reset();
  }
});

test("each question gets its own last chance: a line that answered after one sleep may sleep again", context => {
  const line = harness(context);
  line.watch.open();
  for (let count = 0; count < 3; count += 1) {
    line.pass(2_500); // The last question is on its way when the computer goes to sleep.
    line.sleep(60_000);
    line.pass(2 * STEP_MS);
    assert.equal(line.dead, 0, "the answer may still wait to be read");
    line.watch.heard();
  }
});

test("the page asks at once when the network comes back or somebody looks at it", context => {
  const line = harness(context), page = Object.assign(new EventTarget(), { document: Object.assign(new EventTarget(), { visibilityState: "visible" }) });
  const stop = askWhenPageWakes(line.watch, page as never);
  line.watch.open();
  line.pass(1_000, true);
  const before = line.asked;
  page.document.dispatchEvent(new Event("visibilitychange"));
  assert.equal(line.asked, before + 1);
  page.dispatchEvent(new Event("online"));
  assert.equal(line.asked, before + 2);
  line.pass(LINE_WAKE_ANSWER_LIMIT_MS);
  assert.equal(line.dead, 1, "a change of network is noticed sooner");
  stop();
  line.watch.open();
  const afterwards = line.asked;
  for (const target of [page, page.document]) for (const event of ["online", "pageshow", "visibilitychange"]) target.dispatchEvent(new Event(event));
  assert.equal(line.asked, afterwards, "after leaving nothing on the page asks any more");
});
