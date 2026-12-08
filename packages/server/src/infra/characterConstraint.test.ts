import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { KENNEY_CHARACTER_IDS } from "@gammyverse/shared";

test("the newest character constraint migration allows exactly the shared preset characters", () => {
  const dir = new URL("../../migrations/", import.meta.url);
  const latest = readdirSync(dir).filter((file) => readFileSync(new URL(file, dir), "utf8").includes("app_users_character_id_allowed")).sort().at(-1)!;
  const allowed = [...readFileSync(new URL(latest, dir), "utf8").matchAll(/'(character-[a-z0-9-]+)'/g)].map((match) => match[1]);
  assert.deepEqual([...allowed].sort(), [...KENNEY_CHARACTER_IDS].sort(), `${latest} must list every preset in KENNEY_CHARACTER_IDS`);
});
