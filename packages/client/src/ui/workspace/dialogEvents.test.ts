import assert from "node:assert/strict";
import test from "node:test";
import { dialogEvents } from "./dialogEvents";

test("Escape closes a dialog through its owner, and keys in it do nothing in the office", () => {
  const seen: string[] = [], event = { preventDefault: () => seen.push("prevented"), stopPropagation: () => seen.push("stopped") };
  const { onCancel, onKeyDown, onKeyUp } = dialogEvents(() => seen.push("closed"));
  onCancel(event);
  assert.deepEqual(seen.splice(0), ["prevented", "stopped", "closed"]);
  onKeyDown(event); onKeyUp(event);
  assert.deepEqual(seen, ["stopped", "stopped"]);
});
