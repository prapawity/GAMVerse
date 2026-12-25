import assert from "node:assert/strict";
import test from "node:test";
import type { Place } from "./frameState";
import { found } from "./placeList";

const places: Place[] = [{ id: "a", name: "Village café", kind: "shared" }, { id: "b", name: "ห้องสมุด", kind: "shared" }, { id: "c", name: "Team 1", kind: "team" }];
const ids = (typed: string) => found(places, typed).map(({ id }) => id);

test("a part of the name finds a place, in Thai and in English, and nothing typed shows all", () => {
  assert.deepEqual(ids("  "), ["a", "b", "c"]);
  assert.deepEqual(ids("CAF"), ["a"]);
  assert.deepEqual(ids("สมุด"), ["b"]);
  assert.deepEqual(ids("pool"), []);
});
