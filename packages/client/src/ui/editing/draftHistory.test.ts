import assert from "node:assert/strict";
import test from "node:test";
import { changeDraft, changeEveryStep, historyKey, redoDraft, startHistory, undoDraft } from "./draftHistory.js";

const press = (key: string, code: string, held: Partial<Record<"ctrlKey" | "metaKey" | "altKey" | "shiftKey", boolean>>) => historyKey({ key, code, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...held });

test("undo goes back step by step to the start, redo brings each step again, and a new change ends redo", () => {
  let history = startHistory("a");
  for (const next of ["b", "c", "d"]) history = changeDraft(history, next);
  const back: string[] = [];
  for (let i = 0; i < 5; i++) { history = undoDraft(history); back.push(history.present); }
  assert.deepEqual(back, ["c", "b", "a", "a", "a"]);
  history = redoDraft(history); assert.equal(history.present, "b");
  history = changeDraft(history, "x");
  assert.equal(redoDraft(history).present, "x");
  assert.equal(undoDraft(history).present, "b");
});

test("a change that changes nothing is no step, and letters typed one after the other are one step", () => {
  const start = startHistory("a");
  assert.equal(changeDraft(start, "a"), start);
  let history = changeDraft(changeDraft(changeDraft(start, "n", "name"), "na", "name"), "nam", "name");
  assert.equal(undoDraft(history).present, "a");
  history = changeDraft(changeDraft(history, "other"), "again", "name");
  assert.equal(undoDraft(history).present, "other", "the same field later is a step of its own");
});

test("a new desk owner stands in every step, also after undo and redo", () => {
  const step = (work: string) => ({ work, owner: "nobody" });
  let history = undoDraft(changeDraft(changeDraft(startHistory(step("a")), step("b")), step("c")));
  history = changeEveryStep(history, (entry) => ({ ...entry, owner: "ann" }));
  assert.deepEqual([undoDraft(history).present, history.present, redoDraft(history).present].map((entry) => `${entry.work} ${entry.owner}`), ["a ann", "b ann", "c ann"]);
  assert.equal(changeEveryStep(history, (entry) => entry), history, "nothing new keeps the object, so nothing is drawn again");
});

test("the keys for undo and redo, on Windows, Mac and a Thai keyboard", () => {
  assert.equal(press("z", "KeyZ", { ctrlKey: true }), "undo");
  assert.equal(press("z", "KeyZ", { metaKey: true }), "undo");
  assert.equal(press("Z", "KeyZ", { metaKey: true, shiftKey: true }), "redo");
  assert.equal(press("y", "KeyY", { ctrlKey: true }), "redo");
  assert.equal(press("ผ", "KeyZ", { ctrlKey: true }), "undo");
  assert.equal(press("z", "KeyY", { ctrlKey: true }), "undo", "a German keyboard has Z at the place of Y");
  assert.equal(press("z", "KeyZ", {}), null);
  assert.equal(press("z", "KeyZ", { ctrlKey: true, altKey: true }), null);
  assert.equal(press("x", "KeyX", { ctrlKey: true }), null);
});
