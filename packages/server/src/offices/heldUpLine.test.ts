import assert from "node:assert/strict";
import test from "node:test";
import { MOVEMENT_INPUT_TIMEOUT_MS } from "./travelSpeed.js";
import { withWalkRoom } from "./walkRoomKit.js";

const layout = { dimensions: { width: 60, depth: 60 } };
const right = { x: 1, z: 0, sprint: false }, stop = { x: 0, z: 0, sprint: false };

test("somebody who walks goes on while one lost packet holds the line up for 400 ms, and stops when the line stays silent", () => withWalkRoom({ layout, people: { ann: { x: 0, z: 0 } } }, async kit => {
  await kit.say("ann", "input", right);
  await kit.tick(0.35);
  const held = kit.player("ann").x;
  await kit.tick(0.05);
  assert.ok(kit.player("ann").x > held, "still walking after 400 ms");
  await kit.tick(0.1);
  const stopped = kit.player("ann").x;
  await kit.tick(2);
  assert.equal(kit.player("ann").x, stopped, "and not a step later than half a second");
  assert.ok(MOVEMENT_INPUT_TIMEOUT_MS <= 500);
}));

test("when held-up messages arrive all at once, the last one counts: the person stops", () => withWalkRoom({ layout, people: { ann: { x: 0, z: 0 } } }, async kit => {
  for (let count = 0; count < 6; count += 1) await kit.say("ann", "input", right);
  await kit.say("ann", "input", stop);
  await kit.tick(0.5);
  assert.equal(kit.player("ann").x, 0);
}));

test("a wall stops the walker also while no message comes", () => withWalkRoom({ layout: { ...layout, walls: [{ id: "wall", axis: "vertical", x: 1.2, z: 0, length: 20, thickness: 0.2, height: 2.4 }] } as never, people: { ann: { x: 0, z: 0 } } }, async kit => {
  await kit.say("ann", "input", { ...right, sprint: true });
  await kit.tick(1);
  assert.ok(kit.player("ann").x > 0 && kit.player("ann").x < 1.2, String(kit.player("ann").x));
}));
