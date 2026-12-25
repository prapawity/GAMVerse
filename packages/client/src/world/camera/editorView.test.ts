import assert from "node:assert/strict";
import test from "node:test";
import { editorView } from "./editorView.js";

test("the map editor opens in 3D and gives the 2D view back when it closes", () => {
  const open = editorView(true, { view: "2d", returnTo2d: false });
  assert.deepEqual(open, { view: "3d", returnTo2d: true });
  assert.deepEqual(editorView(true, open), open, "reopening the scene while editing keeps the way back");
  assert.deepEqual(editorView(false, open), { view: "2d", returnTo2d: false });
});

test("somebody who works in 3D stays there", () => {
  const now = { view: "3d", returnTo2d: false } as const;
  assert.equal(editorView(true, now), now);
  assert.equal(editorView(false, now), now);
});
