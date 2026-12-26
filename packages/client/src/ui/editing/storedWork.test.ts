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
  full.clear();
});

test("original and village recovery keep distinct keys, including names ending in .village", () => {
  const storage = place();
  const original = storedWork("map", "pair", "ann.village", storage);
  const village = storedWork("map", "pair", "ann", storage, "village");
  original.write({ base: map("Old"), draft: map("Ann's original"), version: 1 });
  village.write({ base: map("Village"), draft: map("Ann's village"), version: 2 });
  assert.equal(original.read()?.draft.zones[0]?.name, "Ann's original");
  assert.equal(village.read()?.draft.zones[0]?.name, "Ann's village");
  village.clear();
  assert.ok(original.read());
  assert.ok(storage.kept.has("gammyverse.unsaved.map.pair.ann.village"), "legacy original key stays unchanged");
});

test("a full browser preserves the newest recovery in this tab across layout switches", () => {
  const storage = place();
  const full = { ...storage, setItem() { throw new Error("QuotaExceededError"); } };
  const original = storedWork("map", "full-pair", "ann", full);
  assert.equal(original.write({ base: map("Before"), draft: map("Unsaved"), version: 1 }), false);
  assert.equal(storedWork("map", "full-pair", "ann", full, "village").read(), null);
  assert.equal(storedWork("map", "full-pair", "ann", full).read()?.draft.zones[0]?.name, "Unsaved");
  original.clear();
});

test("failed dirty recovery keeps a browser leave warning until saved or discarded", () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "window");
  const events = new EventTarget();
  Object.defineProperty(globalThis, "window", { configurable: true, value: {
    addEventListener: events.addEventListener.bind(events), removeEventListener: events.removeEventListener.bind(events),
  } });
  const storage = place();
  let full = true;
  const limited = { ...storage, setItem(key: string, value: string) { if (full) throw new Error("QuotaExceededError"); storage.setItem(key, value); } };
  const original = storedWork("map", "leave-warning", "ann", limited);
  const village = storedWork("map", "leave-warning", "ann", limited, "village");
  const warning = () => { const event = new Event("beforeunload", { cancelable: true }); events.dispatchEvent(event); return event.defaultPrevented; };
  try {
    assert.equal(warning(), false);
    original.write({ base: map("Before"), draft: map("Original work"), version: 1 });
    village.write({ base: map("Before"), draft: map("Village work"), version: 1 });
    assert.equal(warning(), true);
    assert.ok(original.read());
    full = false;
    original.write({ base: map("Before"), draft: map("Original work"), version: 1 });
    assert.equal(warning(), true, "another layout still needs recovery");
    village.clear();
    assert.equal(warning(), false, "the last recovery removed its handler");
  } finally {
    original.clear(); village.clear();
    if (previous) Object.defineProperty(globalThis, "window", previous);
    else Reflect.deleteProperty(globalThis, "window");
  }
});

test("expanded village drafts never overwrite original or earlier village recovery", () => {
  const storage=place();
  for(const kind of ["original","village","ten-teams"] as const) {
    assert.equal(storedWork("map","office","ann",storage,kind).write({base:map("Base"),draft:map(kind),version:2}),true);
  }
  assert.equal(storage.kept.size,3);
  for(const kind of ["original","village","ten-teams"] as const)assert.equal(storedWork("map","office","ann",storage,kind).read()?.draft.zones[0].name,kind);
  storedWork("map","office","ann",storage,"ten-teams").clear();
  assert.ok(storedWork("map","office","ann",storage,"original").read());
  assert.ok(storedWork("map","office","ann",storage,"village").read());
});
