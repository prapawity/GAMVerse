import assert from "node:assert/strict";
import test from "node:test";
import { handleDrawerEscape } from "./useDrawerFocus";

test("drawer Escape closes and restores focus after consuming the event", () => {
  const actions: string[] = [];
  handleDrawerEscape({ key: "Escape", defaultPrevented: false,
    preventDefault: () => actions.push("prevent"), stopPropagation: () => actions.push("stop") },
  () => actions.push("close"), () => actions.push("focus"));
  assert.deepEqual(actions, ["prevent", "stop", "close", "focus"]);
});

test("a consumed Escape and typing keys leave the drawer open", () => {
  let closes = 0;
  const unexpected = () => { throw new Error("Unhandled keys must propagate"); };
  for (const input of [{ key: "Escape", defaultPrevented: true }, { key: "w", defaultPrevented: false }]) {
    handleDrawerEscape({ ...input, preventDefault: unexpected, stopPropagation: unexpected }, () => closes++, unexpected);
  }
  assert.equal(closes, 0);
});
