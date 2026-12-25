import assert from "node:assert/strict";
import test from "node:test";
import { PictureShelf } from "./pictures";

test("a new picture is told to those who look, and leaves the others as they are", () => {
  const shelf = new PictureShelf(), track = { attach() {}, detach() {} };
  let told = 0;
  const leave = shelf.subscribe(() => { told += 1; });
  shelf.put({ cameras: { ann: track } });
  shelf.put({ myScreen: track });
  assert.deepEqual([told, shelf.get().cameras.ann, shelf.get().myScreen, shelf.get().shared], [2, track, track, null]);
  leave();
  shelf.put({ shared: track });
  assert.equal(told, 2);
});
