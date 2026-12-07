import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyPropSelection, moveSelection, selectedPropIds, selectProp, selectProps } from "./propSelection";

test("Shift-click builds a multi-selection; a plain click starts over", () => {
  let selection = selectProp(emptyPropSelection, "a", false);
  selection = selectProp(selection, "b", true);
  selection = selectProp(selection, "c", true);
  assert.deepEqual(selectedPropIds(selection), ["a", "b", "c"]);
  selection = selectProp(selection, "b", true);
  assert.deepEqual(selectedPropIds(selection), ["a", "c"], "Shift-click on a selected prop removes it");
  assert.deepEqual(selectedPropIds(selectProp(selection, "d", false)), ["d"]);
  assert.deepEqual(selectedPropIds(selectProp(selection, null, true)), [], "clicking empty map clears");
});

test("dragging one selected prop moves the whole selection, or none of it when one would be refused", () => {
  const props = [{ id: "a", x: 0, z: 0 }, { id: "b", x: 2, z: 0 }, { id: "c", x: 9, z: 9 }];
  const moved = moveSelection(props, ["a", "b"], "a", { x: 1, z: 1 }, () => false)!;
  assert.deepEqual(moved.map((p) => [p.id, p.x, p.z]), [["a", 1, 1], ["b", 3, 1], ["c", 9, 9]]);
  assert.equal(moveSelection(props, ["a", "b"], "a", { x: 1, z: 1 }, (p) => p.id === "b"), null);
});
test("a box replaces the selection, Shift+box adds to it without duplicates, an empty Shift+box keeps it", () => {
  const current = { primary: "a", extra: ["b"] };
  assert.deepEqual(selectProps(current, ["c", "d"], false), { primary: "c", extra: ["d"] });
  assert.deepEqual(selectProps(current, ["b", "c"], true), { primary: "a", extra: ["b", "c"] });
  assert.deepEqual(selectProps(current, [], true), current);
  assert.deepEqual(selectProps(current, [], false), emptyPropSelection);
});
