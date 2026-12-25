import assert from "node:assert/strict";
import test from "node:test";
import { menuOfSelected } from "./propActionMenu.js";

test("after a copy the menu belongs to the framed copy, so Delete removes the copy", () => {
  const menu = { id: "original", x: 10, y: 20 };
  assert.equal(menuOfSelected(menu, "original"), menu);
  assert.deepEqual(menuOfSelected(menu, "copy"), { id: "copy", x: 10, y: 20 });
  assert.equal(menuOfSelected(menu, null), null, "nothing framed, no menu");
  assert.equal(menuOfSelected(null, "copy"), null);
});
