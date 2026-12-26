import assert from "node:assert/strict";
import test from "node:test";
import { duplicatePropKey, duplicateSelected, listenForDuplicateProp } from "./duplicatePropShortcut.js";

test("Ctrl/Cmd+D prevents bookmarks only when a selected editor prop handles duplication", () => {
  for (const modifier of ["ctrlKey", "metaKey"] as const) for (const key of ["d", "D"]) {
    let duplicated = 0, prevented = 0;
    const event = { key, ctrlKey: modifier === "ctrlKey", metaKey: modifier === "metaKey", preventDefault: () => { prevented++; } };
    duplicatePropKey(event, () => { duplicated++; return true; });
    assert.deepEqual([duplicated, prevented], [1, 1]);
    duplicatePropKey(event, () => false); assert.equal(prevented, 1);
  }
});
test("unrelated keys are untouched while typing, repeat and extra modifiers keep the previous policy", () => {
  const run = (extra: object) => {
    let prevented = 0, duplicated = 0;
    duplicatePropKey({ key: "d", ctrlKey: true, metaKey: false, preventDefault: () => { prevented++; }, ...extra }, () => { duplicated++; return true; });
    return [duplicated, prevented];
  };
  assert.deepEqual(run({ ctrlKey: false }), [0, 0]);
  assert.deepEqual(run({ key: "a" }), [0, 0]);
  assert.deepEqual(run({ repeat: true, shiftKey: true, altKey: true, target: { tagName: "INPUT" } }), [1, 1]);
});
test("one key listener reads its current callback and removes that exact listener on cleanup", () => {
  let listener: ((event: KeyboardEvent) => void) | null = null, current = () => false, prevented = 0;
  const target = {
    addEventListener: (type: string, next: (event: KeyboardEvent) => void) => { assert.equal(type, "keydown"); assert.equal(listener, null); listener = next; },
    removeEventListener: (type: string, next: (event: KeyboardEvent) => void) => { assert.equal(type, "keydown"); assert.equal(next, listener); listener = null; },
  } as unknown as Pick<Window, "addEventListener" | "removeEventListener">;
  const stop = listenForDuplicateProp(target, () => current());
  const event = { key: "D", ctrlKey: false, metaKey: true, preventDefault: () => { prevented++; } } as KeyboardEvent;
  listener!(event); current = () => true; listener!(event);
  assert.equal(prevented, 1); stop(); assert.equal(listener, null);
});


test("the real shortcut guard preserves bookmarks for closed editors or no selection", () => {
  for (const [open, selectedId] of [[false, "map-building-one"], [true, null], [true, ""], [true, "prop-one"]] as const) {
    const duplicated: string[] = [];
    let prevented = 0;
    duplicatePropKey({ key: "d", ctrlKey: true, metaKey: false, preventDefault: () => { prevented++; } },
      () => duplicateSelected(open, selectedId, id => { duplicated.push(id); }));
    const handled = open && Boolean(selectedId);
    assert.deepEqual(duplicated, handled ? [selectedId] : []);
    assert.equal(prevented, handled ? 1 : 0);
  }
});
