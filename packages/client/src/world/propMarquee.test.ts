import assert from "node:assert/strict";
import test from "node:test";
import { isMarqueeDrag, propsInScreenBox, screenBox } from "./propMarquee";

test("a box drawn in any direction selects the props whose centre is inside it", () => {
  const props = [{ id: "a", x: 10, y: 10 }, { id: "b", x: 50, y: 50 }, { id: "c", x: 200, y: 20 }, { id: "behind", x: 30, y: 30 }];
  const box = screenBox({ x: 100, y: 100 }, { x: 0, y: 0 });
  assert.deepEqual(propsInScreenBox(props, box, (prop) => (prop.id === "behind" ? null : prop)), ["a", "b"]);
});
test("a tiny drag is a click, not a box", () => {
  assert.equal(isMarqueeDrag(screenBox({ x: 0, y: 0 }, { x: 3, y: 2 })), false);
  assert.equal(isMarqueeDrag(screenBox({ x: 0, y: 0 }, { x: 12, y: 2 })), true);
});
