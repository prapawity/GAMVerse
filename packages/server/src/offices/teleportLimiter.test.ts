import assert from "node:assert/strict";
import test from "node:test";
import { TELEPORTS_PER_SECOND, TELEPORT_BURST, TeleportLimiter } from "./teleportLimiter.js";

test("a person who double-clicks quickly is never stopped, a script is held to a few teleports a second", () => {
  const limiter = new TeleportLimiter();
  const admitted = (id: string, perSecond: number, seconds: number) => {
    let count = 0;
    for (let index = 0; index < perSecond * seconds; index += 1) if (limiter.admit(id, index * 1_000 / perSecond)) count += 1;
    return count;
  };
  assert.equal(admitted("person", 3, 10), 30);
  assert.ok(admitted("script", 110, 10) <= TELEPORT_BURST + TELEPORTS_PER_SECOND * 10);
});

test("the limit counts for one person and ends with the session", () => {
  const limiter = new TeleportLimiter();
  for (let index = 0; index < TELEPORT_BURST; index += 1) limiter.admit("a", 0);
  assert.equal(limiter.admit("a", 0), false);
  assert.equal(limiter.admit("b", 0), true);
  limiter.forget("a");
  assert.equal(limiter.admit("a", 0), true);
});
