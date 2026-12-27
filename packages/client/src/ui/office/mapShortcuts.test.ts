import assert from "node:assert/strict";
import test from "node:test";
import {
  mapShortcut,
  deskShortcut,
  mapShortcutBlocked,
  type MapShortcutContext,
  isMapShortcutCode,
} from "./mapShortcuts";
const press = {
  code: "KeyH",
  repeat: false,
  defaultPrevented: false,
  isComposing: false,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
};
test("physical shortcuts work with Thai keys and leave movement, M and Shift alone", () => {
  for (const [code, action] of [
    ["KeyH", "desk"],
    ["KeyF", "center"],
    ["KeyP", "people"],
    ["KeyR", "rooms"],
  ])
    assert.equal(mapShortcut({ ...press, code }, false), action);
  for (const code of ["KeyW", "KeyM", "ShiftLeft", "Space"]) {
    assert.equal(isMapShortcutCode(code), false);
    assert.equal(mapShortcut({ ...press, code }, false), null);
  }
});
test("shortcuts never capture typing, IME, interactive focus, repeats or modified keys", () => {
  assert.equal(mapShortcut(press, true), null);
  for (const flag of [
    "repeat",
    "defaultPrevented",
    "isComposing",
    "ctrlKey",
    "metaKey",
    "altKey",
    "shiftKey",
  ])
    assert.equal(mapShortcut({ ...press, [flag]: true }, false), null);
  assert.equal(mapShortcut({ ...press, keyCode: 229 }, false), null);
});
test("missing and current desks produce feedback without a route", () => {
  assert.equal(deskShortcut(false, false), "missing");
  assert.equal(deskShortcut(true, true), "here");
  assert.equal(deskShortcut(true, false), "go");
});
const context: MapShortcutContext = {
  available: true,
  panelOpen: false,
  wholeMap: false,
  furnishing: false,
  largeView: false,
  sharing: false,
  hasDialog: false,
  target: null,
  focus: null,
};
const control = (selector: string) => ({
  closest: (query: string) => query.split(",").includes(selector),
});
test("focused frame buttons and map canvas permit shortcuts after click or panel close", () => {
  for (const selector of [
    "button",
    "a",
    '[role="button"]',
    '[role="switch"]',
    "[tabindex]",
    "canvas",
  ]) {
    assert.equal(
      mapShortcutBlocked({
        ...context,
        focus: control(selector),
        target: control(selector),
      }),
      false,
      selector,
    );
  }
});
test("typing and slider focus block shortcuts at either target or active element", () => {
  for (const selector of [
    "input",
    "textarea",
    "select",
    "[contenteditable]",
    '[role="slider"]',
  ]) {
    for (const field of ["target", "focus"] as const) {
      assert.equal(
        mapShortcutBlocked({ ...context, [field]: control(selector) }),
        true,
        `${field}: ${selector}`,
      );
    }
  }
  assert.equal(
    mapShortcutBlocked({
      ...context,
      focus: { closest: () => null, isContentEditable: true },
    }),
    true,
  );
});
test("unavailable app, panels, whole map, furnishing, large view, sharing and dialogs block all map shortcuts", () => {
  assert.equal(mapShortcutBlocked(context), false);
  assert.equal(mapShortcutBlocked({ ...context, available: false }), true);
  for (const flag of [
    "panelOpen",
    "wholeMap",
    "furnishing",
    "largeView",
    "sharing",
    "hasDialog",
  ] as const) {
    assert.equal(mapShortcutBlocked({ ...context, [flag]: true }), true, flag);
  }
});
