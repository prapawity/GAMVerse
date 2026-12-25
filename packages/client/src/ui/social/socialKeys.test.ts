import assert from "node:assert/strict";
import test from "node:test";
import { socialKey } from "./socialKeys.js";

const press = (code: string, more = {}) => socialKey({ code, repeat: false, ctrlKey: false, metaKey: false, altKey: false, ...more });

test("numbers react and X uses the thing beside me", () => {
  assert.deepEqual([press("Digit1"), press("Digit6"), press("KeyX"), press("Digit7"), press("KeyQ")], [{ reaction: 0 }, { reaction: 5 }, "use", null, null]);
  assert.equal(press("Digit1", { repeat: true }), null);
});

test("with Ctrl, Cmd or Alt they belong to the browser: changing the tab sends no reaction", () => {
  for (const key of ["ctrlKey", "metaKey", "altKey"]) for (const code of ["Digit1", "Digit2", "KeyX"]) assert.equal(press(code, { [key]: true }), null, `${key} ${code}`);
});
