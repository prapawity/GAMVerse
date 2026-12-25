import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { isChordKey, isKeyChord } from "./keyChord.js";

const held = (key?: "ctrlKey" | "metaKey" | "altKey") => ({ ctrlKey: false, metaKey: false, altKey: false, ...(key ? { [key]: true } : {}) });

test("Ctrl+Z is no office key, a bare letter is", () => {
  for (const key of ["ctrlKey", "metaKey", "altKey"] as const) assert.equal(isKeyChord(held(key)), true);
  assert.equal(isKeyChord(held()), false, "Shift is not asked, because Shift is running");
  assert.deepEqual(["MetaLeft", "ControlRight", "AltLeft", "ShiftLeft", "KeyW"].map(isChordKey), [true, true, true, false, false]);
});

test("every handler of a one-letter key asks for it", () => {
  // The handlers live inside two large components that cannot run here, so this reads how each one begins.
  for (const [file, handlers] of [["./WorldCanvas.tsx", ["onVehicleExit", "onVehicleKeyDown", "onGhostModeKeyDown", "onMapEditKeyDown"]], ["./firstPerson/useFirstPerson.ts", ["onKeyDown"]], ["../ui/OfficeApp.tsx", ["onKeyDown"]]] as const) {
    const source = readFileSync(new URL(file, import.meta.url), "utf8");
    for (const name of handlers) assert.match(source.split(`const ${name} = (event: KeyboardEvent) => {`)[1]?.slice(0, 1600) ?? "", /isKeyChord\(event\)/, `${file} ${name}`);
  }
});
