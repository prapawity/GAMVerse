import assert from "node:assert/strict";
import test from "node:test";
import { isTyping, zoneMapKeyAction } from "../ui/workspace/zoneMapKeys";
import { closeOnEscape } from "./closeOnEscape";

const press = (key: string) => ({ key, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } });

test("Escape closes the open menu and nothing behind it", () => {
  let closed = 0, left = 0;
  const event = press("Escape");
  assert.equal(closeOnEscape(event, () => { closed += 1; }), true);
  assert.equal(closeOnEscape(event, () => { left += 1; }), false, "the key is used up");
  assert.deepEqual([closed, left, event.defaultPrevented], [1, 0, true]);
  assert.equal(closeOnEscape(press("a"), () => { closed += 1; }), false);
  assert.equal(closed, 1);
});

test("M opens the zone map and closes it again, Escape closes it", () => {
  const open = { open: true, blocked: true, unavailable: false }, shut = { open: false, blocked: false, unavailable: false }, key = (code: string, more = {}) => ({ code, repeat: false, typing: false, ...more });
  assert.equal(zoneMapKeyAction(key("KeyM"), shut), "open");
  assert.equal(zoneMapKeyAction(key("KeyM"), open), "close", "the map itself is the dialog that blocks other keys");
  assert.equal(zoneMapKeyAction(key("Escape"), open), "close");
  assert.equal(zoneMapKeyAction(key("Escape"), shut), null);
  assert.equal(zoneMapKeyAction(key("KeyM"), { ...shut, blocked: true }), null, "behind another dialog");
  assert.equal(zoneMapKeyAction(key("KeyM"), { ...shut, unavailable: true }), null);
  for (const more of [{ typing: true }, { repeat: true }]) for (const state of [open, shut]) assert.equal(zoneMapKeyAction(key("KeyM", more), state), null);
  assert.equal(isTyping(null), false);
});
