import assert from "node:assert/strict";
import test from "node:test";
import { KENNEY_CHARACTER_IDS } from "@gammyverse/shared";
import { characterGroups } from "./characterGroups";

test("all supplied characters and 70% of the original cast appear once, and retired selections remain available", () => {
  const groups = characterGroups(null);
  const supplied = KENNEY_CHARACTER_IDS.filter(id => id.startsWith("character-supplied-"));
  const ids = groups.flatMap(group => group.ids);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(supplied.length, 130);
  assert.ok(supplied.every(id => ids.includes(id)));
  assert.equal(ids.length - supplied.length, 119);
  assert.ok(!ids.includes("character-original-cinder-02"));
  assert.deepEqual(characterGroups("character-original-cinder-02").at(-1)?.ids, ["character-original-cinder-02"]);
  assert.equal(groups.find(group => group.label === "Harbour")?.ids.includes("character-hero-rocco"), true);
  assert.ok(characterGroups("character-female-a").some(group => group.ids.includes("character-female-a")));
  assert.equal(characterGroups("custom-abc").length, groups.length);
});
