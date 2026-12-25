import assert from "node:assert/strict";
import test from "node:test";
import { propDefinitionsByAsset } from "./propCatalogIndex.js";
import { ROOM_PROP_CATALOG, roomPropDefinition } from "./roomLayout.js";
import { readRoomLayoutProps } from "./roomLayoutProps.js";
import type { RoomPropDefinition } from "./roomPropTypes.js";

const CATALOG_SIZE = 500, PROPS = 400;

/** A catalogue that counts how often the name of one of its objects is read. */
function countingCatalog() {
  const count = { reads: 0 };
  const catalog = Array.from({ length: CATALOG_SIZE }, (_, i) => ({
    get asset() { count.reads += 1; return `thing-${i}`; }, label: `Thing ${i}`, width: 1, depth: 1, height: 1, collision: false, group: "Things", preview: "",
  })) as unknown as RoomPropDefinition[];
  return { catalog, count };
}

test("reading the props of an office does not search the whole catalogue for each prop", () => {
  const { catalog, count } = countingCatalog();
  const stored = Array.from({ length: PROPS }, (_, i) => ({ id: `p${i}`, asset: `thing-${CATALOG_SIZE - 1 - (i % 50)}`, x: i, z: 1, rotation: 0 }));
  assert.equal(readRoomLayoutProps(stored, catalog).length, PROPS);
  assert.ok(count.reads <= CATALOG_SIZE * 3 + PROPS * 2, `${count.reads} reads of names`);
  count.reads = 0;
  readRoomLayoutProps(stored, catalog);
  assert.ok(count.reads <= PROPS * 2, `the second time the index is there already: ${count.reads} reads`);
});

test("the index finds what a search through the list finds, and the first of two equal names", () => {
  for (let i = 0; i < ROOM_PROP_CATALOG.length; i += 37) {
    const { asset } = ROOM_PROP_CATALOG[i]!;
    assert.equal(roomPropDefinition(asset), ROOM_PROP_CATALOG.find((item) => item.asset === asset));
  }
  assert.equal(roomPropDefinition("no-such-thing"), undefined);
  const twice = [{ asset: "a", label: "first" }, { asset: "a", label: "second" }] as unknown as RoomPropDefinition[];
  assert.equal(propDefinitionsByAsset(twice).get("a")?.label, "first");
});
