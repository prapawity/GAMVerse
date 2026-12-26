import { isValidMovementInput } from "./index.ts";
import assert from "node:assert/strict";
import test from "node:test";
import { INPUT_HEARTBEAT_INTERVAL_MS, INPUT_MIN_INTERVAL_MS, InputSendGate } from "./inputDelivery.ts";

const INITIAL_TIME_MS = 0;
const BEFORE_MIN_INTERVAL_MS = 29;
const MIN_INTERVAL_MS = 30;
const BEFORE_HEARTBEAT_MS = 49;
const HEARTBEAT_MS = 50;
const ONE_SECOND_MS = 1_000;
const ONE_MS = 1;
const MAX_INPUT_MESSAGES_PER_SECOND_COUNT = 34;
const RETRY_INPUT_PERIOD_MS = MIN_INTERVAL_MS + ONE_MS;
const IDLE_INPUT = { x: 0, z: 0, sprint: false };
const FORWARD_INPUT = { x: 0, z: -1, sprint: false };
const SPRINT_INPUT = { ...FORWARD_INPUT, sprint: true };
const INITIAL_AIM_RAD = 0;
const LATEST_AIM_RAD = Math.PI / 2;

test("uses the server's 30 ms minimum and the existing 50 ms heartbeat", () => {
  assert.equal(INPUT_MIN_INTERVAL_MS, MIN_INTERVAL_MS);
  assert.equal(INPUT_HEARTBEAT_INTERVAL_MS, HEARTBEAT_MS);
});

test("coalesces key changes but sends the first moving-to-stop transition immediately", () => {
  const gate = new InputSendGate();
  assert.deepEqual(gate.take(IDLE_INPUT, INITIAL_TIME_MS), IDLE_INPUT);
  assert.equal(gate.take(FORWARD_INPUT, BEFORE_MIN_INTERVAL_MS), null);
  assert.deepEqual(gate.take(SPRINT_INPUT, MIN_INTERVAL_MS), SPRINT_INPUT);
  assert.deepEqual(gate.take(IDLE_INPUT, BEFORE_HEARTBEAT_MS), IDLE_INPUT);
  assert.equal(gate.take(IDLE_INPUT, MIN_INTERVAL_MS + MIN_INTERVAL_MS), null);
});

test("sends unchanged intent only as a heartbeat, including idle intent", () => {
  for (const input of [IDLE_INPUT, FORWARD_INPUT]) {
    const gate = new InputSendGate();
    assert.deepEqual(gate.take(input, INITIAL_TIME_MS), input);
    assert.equal(gate.take({ ...input }, BEFORE_HEARTBEAT_MS), null);
    assert.deepEqual(gate.take({ ...input }, HEARTBEAT_MS), input);
  }
});

test("recognizes sprint changes and snapshots mutable caller input", () => {
  const gate = new InputSendGate();
  const input = { ...FORWARD_INPUT };
  gate.take(input, INITIAL_TIME_MS);
  input.sprint = true;
  assert.deepEqual(gate.take(input, MIN_INTERVAL_MS), SPRINT_INPUT);
});

test("caps non-stop direction changes at 34 sends in a one-second window", () => {
  const gate = new InputSendGate();
  const sentAtMs: number[] = [];
  for (let timeMs = INITIAL_TIME_MS; timeMs < ONE_SECOND_MS; timeMs += ONE_MS) {
    const input = timeMs % RETRY_INPUT_PERIOD_MS === INITIAL_TIME_MS ? FORWARD_INPUT : { x: 1, z: 0 };
    if (gate.take(input, timeMs)) sentAtMs.push(timeMs);
  }
  assert.ok(sentAtMs.length <= MAX_INPUT_MESSAGES_PER_SECOND_COUNT);
  for (let index = ONE_MS; index < sentAtMs.length; index += ONE_MS) {
    assert.ok(sentAtMs[index] - sentAtMs[index - ONE_MS] >= MIN_INTERVAL_MS);
  }
});

test("coalesces look-only changes and FPP exit through the minimum interval", () => {
  const gate = new InputSendGate();
  const initialLook = { ...IDLE_INPUT, facingYaw: INITIAL_AIM_RAD };
  const latestLook = { ...IDLE_INPUT, facingYaw: LATEST_AIM_RAD };
  assert.deepEqual(gate.take(initialLook, INITIAL_TIME_MS), initialLook);
  assert.equal(gate.take(latestLook, BEFORE_MIN_INTERVAL_MS), null);
  assert.deepEqual(gate.take(latestLook, MIN_INTERVAL_MS), latestLook);
  assert.equal(gate.take(IDLE_INPUT, BEFORE_HEARTBEAT_MS), null);
  assert.deepEqual(gate.take(IDLE_INPUT, MIN_INTERVAL_MS + MIN_INTERVAL_MS), IDLE_INPUT);
});

test("a real stop bypasses the interval once, retaining facing and sequence without accelerating idle or look traffic", () => {
  const gate = new InputSendGate();
  gate.take({ x: 1, z: 0, moveSeq: 1 }, 0);
  const stop = { x: 0, z: 0, facingYaw: 1.2, moveSeq: 2 };
  assert.deepEqual(gate.take(stop, 1), stop);
  assert.equal(gate.take(stop, 2), null);
  assert.equal(gate.take({ ...stop, facingYaw: 2 }, 3), null);
  assert.equal(gate.take({ x: 1, z: 0, moveSeq: 3 }, 4), null);
  assert.deepEqual(gate.take({ x: 1, z: 0, moveSeq: 3 }, 31), { x: 1, z: 0, moveSeq: 3 });
});

test("movement sequences are optional positive uint32 whole numbers", () => {
  for (const moveSeq of [1, 0xffffffff]) assert.ok(isValidMovementInput({ x: 0, z: 0, moveSeq }));
  assert.ok(isValidMovementInput({ x: 0, z: 0 }));
  for (const moveSeq of [0, -1, 0x100000000, 1.1, NaN, Infinity, "1", null])
    assert.equal(isValidMovementInput({ x: 0, z: 0, moveSeq }), false, String(moveSeq));
});

test("rapid move-stop alternation sends at most one priority stop for each transmitted movement", () => {
  const gate = new InputSendGate();
  let movements = 0,
    stops = 0;
  for (let nowMs = 0; nowMs < ONE_SECOND_MS; nowMs += ONE_MS) {
    const input = nowMs % 2 === 0 ? FORWARD_INPUT : IDLE_INPUT;
    if (!gate.take(input, nowMs)) continue;
    if (input.x !== 0 || input.z !== 0) movements++;
    else stops++;
    assert.ok(stops <= movements);
    assert.ok(movements - stops <= 1);
  }
  assert.ok(movements <= MAX_INPUT_MESSAGES_PER_SECOND_COUNT);
  assert.equal(stops, movements);
});
