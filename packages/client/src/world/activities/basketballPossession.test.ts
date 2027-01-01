import test from "node:test";
import assert from "node:assert/strict";
import type { ActivitySnapshot } from "@gammyverse/shared";
import { BasketballPossessions } from "./basketballPossession";
const game = (mode: string, ownerSessionId?: string, steal = false) => ({ propId: "court", phase: "playing", basketball: { ball: { mode, ownerSessionId, atMs: 1000 }, actions: steal ? { b: { kind: "steal", startedAtMs: 1000 } } : {} } } as ActivitySnapshot);
test("a received pass gathers once then resumes dribbling", () => {
  const tracker = new BasketballPossessions();
  assert.equal(tracker.observe(game("pass"), 1000), undefined);
  assert.equal(tracker.observe(game("held", "b"), 1100)?.kind, "catch");
  assert.equal(tracker.observe(game("held", "b"), 1200)?.startedAtMs, 1100);
  assert.equal(tracker.observe(game("held", "b"), 1500), undefined);
});
test("a successful steal gathers and losing possession clears the catch", () => {
  const tracker = new BasketballPossessions();
  tracker.observe(game("held", "a"), 1000);
  assert.equal(tracker.observe(game("held", "b", true), 1100)?.kind, "catch");
  assert.equal(tracker.observe(game("pass"), 1150), undefined);
  assert.equal(tracker.observe(game("held", "b"), 1200)?.startedAtMs, 1200);
});
