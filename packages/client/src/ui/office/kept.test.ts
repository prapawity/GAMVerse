import assert from "node:assert/strict";
import test from "node:test";
import { storedMessageSound } from "./messageSound";
import { officeFrameState } from "./officeFrameState";
import { EMPTY_STATE } from "../frame/look/emptyState";
import { NOW, OPEN, source } from "./testOffice";

const place = () => { const kept = new Map<string, string>(); return { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => { kept.set(key, value); } }; };
const broken = { getItem(): string { throw new Error("no"); }, setItem() { throw new Error("no"); } };

test("a new day does not put Today on the map, but the panel can still be opened", () => {
  const morning = source({ nowMs: NOW + 24 * 3_600_000 });
  const initial = officeFrameState(morning, OPEN, EMPTY_STATE);
  assert.equal(initial.open, null);
  assert.equal("todayShown" in initial, false);
  assert.equal(officeFrameState(morning, { ...OPEN, panel: "today" }, initial).open, "today");
});

test("a new message makes a sound until that is switched off", () => {
  const here = place();
  assert.equal(storedMessageSound.isOn(here), true);
  storedMessageSound.set(false, here);
  assert.equal(storedMessageSound.isOn(here), false);
});

test("a browser that keeps nothing still plays message sounds", () => {
  storedMessageSound.set(false, broken);
  assert.equal(storedMessageSound.isOn(broken), true);
});
