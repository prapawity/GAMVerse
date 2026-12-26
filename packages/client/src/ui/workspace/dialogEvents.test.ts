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

test("a busy dialog suppresses both Escape keys before the browser can force a native close", () => {
  let prevented = 0;
  const event = { key: "Escape", preventDefault: () => prevented++, stopPropagation: () => {} };
  const busy = dialogEvents();
  busy.onKeyDown(event);
  busy.onKeyDown(event);
  busy.onKeyDown({ ...event, key: "Tab" });
  assert.equal(prevented, 2);
  busy.onCancel(event);
  assert.equal(prevented, 3);
  dialogEvents(() => {}).onKeyDown(event);
  assert.equal(prevented, 3);
});
