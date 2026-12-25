import assert from "node:assert/strict";
import test from "node:test";
import { DOOR_ASK_AGAIN_MS, DOOR_ASKS_MOST, DoorQuestion } from "./doorQuestion";

function question() {
  const sent: string[] = [], waits: { run(): void; ms: number }[] = [];
  const door = new DoorQuestion((id) => sent.push(id), () => `q${sent.length + 1}`, (run, ms) => { const wait = { run, ms }; waits.push(wait); return () => { waits.splice(waits.indexOf(wait), 1); }; });
  return { door, sent, waits };
}

test("a refused question of the page is asked again later and is nobody's error", () => {
  const { door, sent, waits } = question();
  door.ask();
  assert.equal(door.answered("q1", false), true);
  assert.deepEqual([sent, waits.map((wait) => wait.ms)], [["q1"], [DOOR_ASK_AGAIN_MS]]);
  waits.pop()!.run();
  assert.equal(door.answered("q2", true), true);
  assert.deepEqual([sent, waits], [["q1", "q2"], []]);
});

test("what somebody pressed is not mine, so its error is shown", () => {
  const { door } = question();
  door.ask();
  assert.equal(door.answered("pressed", false), false);
});

test("it gives up after a while, and nothing is asked for a door that is left", () => {
  const { door, sent, waits } = question();
  door.ask();
  for (let round = 1; round < DOOR_ASKS_MOST; round++) { door.answered(`q${round}`, false); waits.pop()!.run(); }
  door.answered(`q${DOOR_ASKS_MOST}`, false);
  assert.deepEqual([sent.length, waits.length], [DOOR_ASKS_MOST, 0]);
  const other = question();
  other.door.ask(); other.door.answered("q1", false); other.door.stop();
  assert.equal(other.waits.length, 0);
});
