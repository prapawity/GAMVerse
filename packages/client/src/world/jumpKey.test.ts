import assert from "node:assert/strict";
import test from "node:test";
import { registerJumpKey } from "./jumpKey.js";

function keyboard(gameOwnsSpace?: () => boolean) {
  const handlers = new Map<string, (event: KeyboardEvent) => void>();
  let jumps = 0;
  const stop = registerJumpKey({ addEventListener: (type: string, handler: unknown) => { handlers.set(type, handler as never); }, removeEventListener: (type: string) => { handlers.delete(type); } } as never, () => { jumps += 1; }, gameOwnsSpace);
  /** True when the browser no longer does its own thing with the key. */
  const press = (type: "keydown" | "keyup", more: Record<string, unknown> = {}) => {
    let prevented = false;
    handlers.get(type)!({ code: "Space", ctrlKey: false, metaKey: false, altKey: false, repeat: false, target: { closest: () => null, tagName: "CANVAS" }, preventDefault: () => { prevented = true; }, stopImmediatePropagation: () => {}, ...more } as never);
    return prevented;
  };
  return { press, stop, handlers, jumps: () => jumps };
}

test("basketball receives both Space edges even when jump registered first", () => {
  let playing = true;
  const { press, jumps } = keyboard(() => playing);
  assert.deepEqual([press("keydown"), press("keydown", { repeat: true }), press("keyup")], [false, false, false]);
  assert.equal(jumps(), 0);
  playing = false;
  assert.equal(press("keydown"), true);
  assert.equal(jumps(), 1);
});

test("Space jumps once, also while it is held down, and never presses a button", () => {
  const { press, jumps, stop, handlers } = keyboard(), button = { closest: () => null, tagName: "BUTTON" };
  assert.deepEqual([press("keydown"), press("keydown", { repeat: true }), press("keyup", { target: button })], [true, true, true]);
  assert.equal(jumps(), 1);
  assert.equal(press("keydown", { code: "KeyA" }), false);
  stop();
  assert.equal(handlers.size, 0);
});

test("Ctrl, Cmd or Alt with Space belongs to the computer: nobody jumps, and no button is pressed when the key comes up", () => {
  const { press, jumps } = keyboard();
  for (const key of ["ctrlKey", "metaKey", "altKey"]) {
    assert.equal(press("keydown", { [key]: true }), false, key);
    assert.equal(press("keyup", { [key]: true }), true, key);
  }
  assert.equal(jumps(), 0);
});

test("a focused walking control gets both edges of Space in 3D", () => {
  const { press, jumps } = keyboard();
  const target = { tagName: "BUTTON", closest: (selector: string) => selector.includes("[data-owns-space]") ? {} : null };
  assert.equal(press("keydown", { target }), false);
  assert.equal(press("keyup", { target }), false);
  assert.equal(jumps(), 0);
});

test("in a text field Space is a space", () => {
  const { press, jumps } = keyboard();
  for (const target of [{ closest: () => ({}), tagName: "TEXTAREA" }, { closest: () => null, tagName: "INPUT", type: "text" }]) assert.deepEqual([press("keydown", { target }), press("keyup", { target })], [false, false]);
  assert.equal(press("keydown", { target: { closest: () => null, tagName: "INPUT", type: "checkbox" } }), true);
  assert.equal(jumps(), 1);
});
