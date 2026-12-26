import assert from "node:assert/strict";
import test from "node:test";
import { LeaveGuard, type UnsavedWork } from "./leaveGuard.js";

function setup(options: { dirty?: boolean; saves?: () => Promise<boolean> } = {}) {
  const log: string[] = [];
  let dirty = options.dirty ?? true;
  const work: UnsavedWork = { kind: "map", what: "Quiet room", save: async () => { log.push("save"); return (options.saves ?? (async () => true))(); }, drop: () => { log.push("drop"); dirty = false; } };
  return { log, guard: new LeaveGuard(() => (dirty ? work : null)), leave: () => { log.push("leave"); } };
}

test("without unsaved work leaving asks nothing", () => {
  const { guard, log, leave } = setup({ dirty: false });
  guard.ask(leave);
  assert.deepEqual([log, guard.read()], [["leave"], null]);
});

test("the Back button of the browser is stopped only while something would be lost", () => {
  const { guard, leave } = setup();
  assert.equal(guard.blocks(), true);
  guard.ask(leave); guard.doNotKeep();
  assert.equal(guard.blocks(), false, "the second Back goes through");
});

test("with unsaved work the question names it and nobody leaves before the answer", () => {
  const { guard, log, leave } = setup();
  guard.ask(leave);
  assert.deepEqual([log, guard.read()], [[], { kind: "map", what: "Quiet room", saving: false }]);
  guard.goOn();
  assert.deepEqual([log, guard.read()], [[], null]);
  guard.ask(leave); guard.doNotKeep();
  assert.deepEqual(log, ["drop", "leave"]);
});

test("Save leaves only when the server has the work, and a second press meanwhile does nothing", async () => {
  const good = setup();
  good.guard.ask(good.leave);
  const saving = good.guard.save();
  assert.equal(good.guard.read()?.saving, true);
  void good.guard.save(); good.guard.doNotKeep(); good.guard.goOn();
  await saving;
  assert.deepEqual([good.log, good.guard.read()], [["save", "leave"], null]);
  for (const saves of [async () => false, async () => { throw new Error("offline"); }]) {
    const bad = setup({ saves });
    bad.guard.ask(bad.leave);
    await bad.guard.save();
    assert.deepEqual([bad.log, bad.guard.read()], [["save"], null], "the person stays in the editor with the work");
  }
});

test("ending a scope unlocks a hung leave question and ignores its late answer during a new question", async () => {
  const answers: ((saved: boolean) => void)[] = [], left: string[] = [];
  const work: UnsavedWork = { kind: "map", what: "Room", save: () => new Promise(resolve => { answers.push(resolve); }), drop: () => {} };
  const guard = new LeaveGuard(() => work);
  guard.ask(() => { left.push("old"); });
  const oldSave = guard.save();
  guard.cancel();
  assert.equal(guard.read(), null);
  guard.ask(() => { left.push("new"); });
  const newSave = guard.save();
  answers[0]!(true); await oldSave;
  assert.equal(guard.read()?.saving, true);
  assert.deepEqual(left, []);
  answers[1]!(true); await newSave;
  assert.deepEqual(left, ["new"]);
});
