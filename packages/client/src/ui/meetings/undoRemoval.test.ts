import assert from "node:assert/strict";
import test from "node:test";
import { putBack, takeOut } from "./undoRemoval.js";

const tasks = ["one", "two", "three"].map((id) => ({ id }));
const ids = (items: { id: string }[]) => items.map((item) => item.id);

test("a removed task comes back into its old place", () => {
  const { items, removed } = takeOut(tasks, "two");
  assert.deepEqual(ids(items), ["one", "three"]);
  assert.deepEqual(ids(putBack(items, removed!)), ["one", "two", "three"]);
});

test("several removals are taken back one after the other", () => {
  const first = takeOut(tasks, "one"), second = takeOut(first.items, "three");
  assert.deepEqual(ids(putBack(putBack(second.items, second.removed!), first.removed!)), ["one", "two", "three"]);
});

test("undo keeps what was added since and never makes a second copy", () => {
  const { items, removed } = takeOut(tasks, "three");
  const more = [...items, { id: "new" }];
  assert.deepEqual(ids(putBack(more, removed!)), ["one", "two", "three", "new"]);
  assert.deepEqual(ids(putBack(tasks, removed!)), ["one", "two", "three"]);
  assert.equal(takeOut(tasks, "nothing").removed, null);
});
