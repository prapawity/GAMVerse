import assert from "node:assert/strict";
import { test } from "node:test";
import { CAST } from "@gammyverse/shared";
import { HEROES } from "./heroAvatars";
import { SIGNATURE_MOVE_NAMES } from "./signatureMoveNames";

/** Words from the moves of other people's series, which the first characters were made after. */
const BORROWED = /rasengan|kamehameha|chidori|amaterasu|masenko|getsuga|titan|breathing|gum-gum|galick|senbonzakura|jambe|destructo|solar|hollow|thunder spear/i;

test("everybody of the cast has a signature move with a name of their own", () => {
  const ids = Object.keys(CAST).sort();
  assert.deepEqual(Object.keys(HEROES).sort(), ids);
  assert.deepEqual(Object.keys(SIGNATURE_MOVE_NAMES).sort(), ids);
  for (const id of ids) {
    assert.equal(HEROES[id]!.move, SIGNATURE_MOVE_NAMES[id], id);
    assert.doesNotMatch(HEROES[id]!.move, BORROWED);
  }
  assert.equal(new Set(Object.values(SIGNATURE_MOVE_NAMES)).size, ids.length, "no name twice");
});
