import assert from "node:assert/strict";
import test from "node:test";
import { ChairKey } from "./chairKey";
const press = { code: "ShiftLeft", repeat: false, isComposing: false, ctrlKey: false, altKey: false, metaKey: false };
test("each standalone Shift release toggles once, preserving consecutive requests", () => {
  const key = new ChairKey();
  for (const code of ["ShiftLeft", "ShiftRight", "ShiftLeft"]) {
    key.down({ ...press, code }, false);
    key.down({ ...press, code, repeat: true }, false);
    assert.equal(key.up({ ...press, code }, false), true);
    assert.equal(key.up({ ...press, code }, false), false);
  }
});
test("typing, modifiers, other keys, pointer presses and blur cancel the chair request", () => {
  const key = new ChairKey();
  key.down(press, true); assert.equal(key.up(press, false), false);
  key.down(press, false); assert.equal(key.up(press, true), false);
  for (const code of ["Tab", "KeyA", "ControlLeft", "AltLeft", "MetaLeft", "ShiftRight"]) {
    key.down(press, false); key.down({ ...press, code }, false); assert.equal(key.up(press, false), false, code);
  }
  for (const field of ["isComposing", "ctrlKey", "altKey", "metaKey"]) {
    key.down({ ...press, [field]: true }, false); assert.equal(key.up(press, false), false, field);
    key.down(press, false); assert.equal(key.up({ ...press, [field]: true }, false), false, field);
  }
  key.down(press, false); key.cancel(); assert.equal(key.up(press, false), false);
});

test("installed handlers send one toggle per standalone release and clean up", async () => {
  const { installChairKey } = await import("./chairKey");
  const target = new EventTarget();
  let sent = 0, blocked = false;
  const dispose = installChairKey(target as unknown as Window, () => blocked, () => sent++);
  const emit = (type: string, fields = {}) => target.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), press, fields));
  emit("keydown"); emit("keyup");
  emit("keydown"); emit("keyup");
  assert.equal(sent, 2, "two rapid taps produce two server toggles");
  for (const cancellation of ["pointerdown", "wheel", "blur"]) { emit("keydown"); emit(cancellation); emit("keyup"); }
  emit("keydown"); emit("keydown", { code: "Tab" }); emit("keyup");
  blocked = true; emit("keydown"); emit("keyup"); blocked = false;
  assert.equal(sent, 2);
  dispose(); emit("keydown"); emit("keyup"); assert.equal(sent, 2);
});

test("pressing Shift during a walk survives repeats and release of a previously held direction", () => {
  const direction = { ...press, code: "KeyW" };
  for (const repeat of [true, false]) {
    const key = new ChairKey();
    key.down(direction, false);
    key.down(press, false);
    if (repeat) key.down({ ...direction, repeat: true }, false);
    else assert.equal(key.up(direction, false), false);
    assert.equal(key.up(press, false), true);
  }
});

test("open help and native dialogs cancel Shift on both press and release without scanning other keys", async () => {
  const { installChairKey } = await import("./chairKey");
  for (const dialog of ['[role="dialog"]', 'dialog[open]']) {
    let opened = false, queries = 0, sent = 0;
    const target = Object.assign(new EventTarget(), {
      document: { querySelector: (selector: string) => { queries++; return opened && selector.includes(dialog) ? {} : null; } },
    });
    const dispose = installChairKey(target as unknown as Window, () => false, () => sent++);
    const emit = (type: string, fields = {}) => target.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), press, fields));
    emit("keydown", { code: "KeyW" }); emit("keyup", { code: "KeyW" });
    assert.equal(queries, 0, "movement keys do not scan the document");
    opened = true; emit("keydown"); emit("keyup");
    assert.equal(sent, 0, `${dialog} blocks both events`);
    opened = false; emit("keydown"); opened = true; emit("keyup");
    assert.equal(sent, 0, "opening a dialog before release cancels the press");
    emit("keydown"); opened = false; emit("keyup");
    assert.equal(sent, 0, "closing a dialog does not arm an earlier blocked press");
    emit("keydown"); emit("keyup");
    assert.equal(sent, 1, "ordinary Shift works after closing the dialog");
    dispose();
  }
});
