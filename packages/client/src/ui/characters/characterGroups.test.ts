import assert from "node:assert/strict";
import test from "node:test";
import { KENNEY_CHARACTER_IDS } from "@gammyverse/shared";
import { characterGroups } from "./characterGroups";

test("every member of a guild appears once under it, and retired selections remain available", () => {
  const groups = characterGroups(null);
  const ids = groups.flatMap(group => group.ids);
  const expected = KENNEY_CHARACTER_IDS.filter(id => (id.startsWith("character-supplied-") || id.startsWith("character-original-") || id.startsWith("character-anime-") || id.startsWith("character-aot-")) || ["character-hero-kaze", "character-hero-ren", "character-hero-sora", "character-hero-rocco"].includes(id));
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual([...ids].sort(), [...expected].sort());
  assert.equal(groups.find(group => group.label === "Harbour")?.ids.includes("character-hero-rocco"), true);
  assert.ok(characterGroups("character-female-a").some(group => group.ids.includes("character-female-a")));
  assert.equal(characterGroups("custom-abc").length, groups.length);
});
