import assert from "node:assert/strict";
import test from "node:test";
import { storedMessageSound } from "./messageSound";
import { todayCard } from "./todayCard";
import { NOW } from "./testOffice";

const place = () => { const kept = new Map<string, string>(); return { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => { kept.set(key, value); } }; };
const broken = { getItem(): string { throw new Error("no"); }, setItem() { throw new Error("no"); } };

test("the card of the day stays closed for this day only", () => {
  const here = place();
  assert.equal(todayCard.isShown(NOW, here), true);
  todayCard.close(NOW, here);
  assert.equal(todayCard.isShown(NOW, here), false);
  assert.equal(todayCard.isShown(NOW + 24 * 3_600_000, here), true);
});

test("a new message makes a sound until that is switched off", () => {
  const here = place();
  assert.equal(storedMessageSound.isOn(here), true);
  storedMessageSound.set(false, here);
  assert.equal(storedMessageSound.isOn(here), false);
});

test("a browser that keeps nothing breaks neither", () => {
  todayCard.close(NOW, broken); storedMessageSound.set(false, broken);
  assert.deepEqual([todayCard.isShown(NOW, broken), storedMessageSound.isOn(broken)], [true, true]);
});
