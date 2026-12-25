import assert from "node:assert/strict";
import test from "node:test";
import { PLAYER_RADIUS_M } from "@gammyverse/shared";
import { FPP_FOV_DEG, FPP_NEAR_M } from "../camera/constants";
import { listenForViewKeys } from "./useFirstPerson";
import type { ViewKeyState } from "./viewRules";

const soon = () => new Promise((resolve) => setTimeout(resolve, 5));

function keyboard(open: { dialog?: boolean } = {}) {
  const listeners = new Set<(event: KeyboardEvent) => void>(), did: string[] = [], state: ViewKeyState = { firstPerson: true, toyBoxOpen: false, map2d: false, editing: false, paused: false }, before = globalThis.document;
  Object.assign(globalThis, { document: { querySelector: () => (open.dialog ? {} : null) } });
  const target = { addEventListener: (_: string, on: (event: KeyboardEvent) => void) => listeners.add(on), removeEventListener: (_: string, on: (event: KeyboardEvent) => void) => listeners.delete(on) } as unknown as Window;
  const stop = listenForViewKeys(target, () => state, { toggleView: () => did.push("view"), setToyBox: (box) => did.push(box ? "open" : "close") });
  const press = (code: string, inField = false, ctrlKey = false) => { const event = { code, ctrlKey, key: code.replace("Key", "").toLowerCase(), repeat: false, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, target: { closest: () => (inField ? {} : null) } }; for (const on of listeners) on(event as unknown as KeyboardEvent); };
  return { press, did, state, target, stop: () => { stop(); Object.assign(globalThis, { document: before }); }, listeners };
}

test("V and B answer at once, but not in a text field", () => {
  const keys = keyboard();
  keys.press("KeyV", true);
  keys.press("KeyB", true);
  keys.press("KeyV", false, true); // Ctrl and V belong to the browser
  assert.deepEqual(keys.did, []);
  keys.press("KeyB");
  keys.press("KeyV");
  assert.deepEqual(keys.did, ["open", "view"]);
  keys.stop();
  assert.equal(keys.listeners.size, 0);
});

test("Escape waits for a card that hears the key later, and closes only that", async () => {
  const keys = keyboard();
  let cardOpen = true;
  keys.target.addEventListener("keydown", (event) => { if (event.code === "Escape" && cardOpen) { cardOpen = false; event.preventDefault(); } });
  keys.press("Escape");
  await soon();
  assert.deepEqual([cardOpen, keys.did.length], [false, 0]);
  keys.press("Escape");
  await soon();
  assert.deepEqual(keys.did, ["view"]);
  keys.stop();
});

test("Escape does not leave while a dialog is open, and closes the toy box first", async () => {
  const dialog = keyboard({ dialog: true });
  dialog.press("Escape");
  await soon();
  assert.deepEqual(dialog.did, []);
  dialog.stop();
  const box = keyboard();
  box.state.toyBoxOpen = true;
  box.press("Escape");
  await soon();
  assert.deepEqual(box.did, ["close"]);
  box.stop();
});

test("the corners of the picture stay in front of a wall that the body touches", () => {
  const up = Math.tan((FPP_FOV_DEG * Math.PI) / 360), corner = FPP_NEAR_M * Math.hypot(1, up, up * (21 / 9));
  assert.ok(corner < PLAYER_RADIUS_M, `${corner} m; nobody comes closer than ${PLAYER_RADIUS_M} m to a wall`);
});
