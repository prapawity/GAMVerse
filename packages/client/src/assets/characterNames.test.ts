import assert from "node:assert/strict";
import test from "node:test";
import { CAST } from "@gammyverse/shared";
import { characterLabel } from "./characterNames";
test("pure character names keep the saved cast names and legacy labels", () => {
  for (const [id, member] of Object.entries(CAST))
    assert.equal(characterLabel(id), member.name, id);
  assert.equal(
    characterLabel("character-kaykit-rogue-hooded"),
    "Rogue · Hooded",
  );
  assert.equal(characterLabel("character-pm-test-person"), "Test Person");
  assert.equal(characterLabel("unknown", 1), "Ben");
});
