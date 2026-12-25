import assert from "node:assert/strict";
import test from "node:test";
import { ROOM_PROP_CATALOG, type RoomLayout } from "@gammyverse/shared";
import { storedWork } from "./storedWork.js";

function place() {
  const kept = new Map<string, string>();
  return { kept, getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => { kept.set(key, value); }, removeItem: (key: string) => { kept.delete(key); } };
}
const item = ROOM_PROP_CATALOG[0]!;
const thing = (x: number) => ({ id: "p", asset: item.asset, x, z: 0, rotation: 0, collision: item.collision, width: item.width, depth: item.depth });
const map = (name: string): RoomLayout => ({ version: 1, props: [thing(1)], walls: [], doors: [], zones: [{ id: "a", name, kind: "meeting", x: 0, z: 0, width: 6, depth: 6, color: "#8ecae6" }] });

test("unsaved work is there again after a reload, for the same person, office and editor only", () => {
  const storage = place(), at = new Date("2026-12-25T14:05:00Z");
  storedWork("map", "office", "ann", storage).write({ base: map("Old"), draft: map("New"), version: 5 }, at);
  const found = storedWork("map", "office", "ann", storage).read();
  assert.deepEqual([found?.base.zones[0]!.name, found?.draft.zones[0]!.name, found?.draft.props.length, found?.version, found?.at], ["Old", "New", 1, 5, at.toISOString()]);
  for (const [kind, office, person] of [["props", "office", "ann"], ["map", "other", "ann"], ["map", "office", "bob"]] as const) assert.equal(storedWork(kind, office, person, storage).read(), null);
  storedWork("map", "office", "ann", storage).clear();
  assert.equal(storedWork("map", "office", "ann", storage).read(), null);
});

test("an empty room counts as work, a damaged copy does not, and a full browser does not stop the editor", () => {
  const storage = place(), store = storedWork("props", "office", "ann", storage);
  store.write({ base: [thing(1)], draft: [], version: 2 });
  assert.deepEqual(store.read()?.draft, []);
  for (const damaged of ["{", "null", "{}", '{"base":[],"draft":[],"version":"1","at":"x"}']) { storage.kept.set([...storage.kept.keys()][0]!, damaged); assert.equal(store.read(), null); }
  const full = storedWork("props", "office", "ann", { ...storage, setItem() { throw new Error("QuotaExceededError"); } });
  assert.equal(full.write({ base: [], draft: [thing(1)], version: 1 }), false);
  assert.equal(storedWork("props", "office", "ann", null).write({ base: [], draft: [], version: 1 }), false);
});
