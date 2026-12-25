import assert from "node:assert/strict";
import { test } from "node:test";
import type { Facing } from "../../figures/figure.js";
import { KENNEY_CHARACTER_IDS } from "../../index.js";
import { characterLook } from "../characterLooks.js";
import { colourDistance } from "../colours.js";
import { faceThings } from "../personLook.js";
import { shownEyes } from "../testing/pictures.js";
import { OFFICE_PEOPLE } from "./officePeople.js";

const PEOPLE = Object.entries(OFFICE_PEOPLE);

test("everybody who does not belong to the cast is an office person with a design", () => {
  const wanted = KENNEY_CHARACTER_IDS.filter((id) => !/^character-(hero|anime|aot)-/.test(id));
  assert.deepEqual(Object.keys(OFFICE_PEOPLE).sort(), [...wanted].sort());
  for (const [id, { look }] of PEOPLE) assert.equal(characterLook(id), look);
  assert.equal(new Set(PEOPLE.map(([, { name }]) => name)).size, PEOPLE.length, "every name once");
});

test("the eyes of all office people are seen from the front and the side", () => {
  for (const [, { name, look }] of PEOPLE) {
    if (faceThings(look).some((thing) => thing === "shades" || thing === "eyepatch")) continue;
    for (const facing of [0, 1, 3] as Facing[]) { const share = shownEyes(look, facing); assert.ok(share > 0.6, `${name} facing ${facing}: ${(share * 100).toFixed(0)}%`); }
  }
});

test("skin, hair and clothes of one person differ clearly", () => {
  const CLEAR = 60;
  for (const [, { name, look }] of PEOPLE) {
    assert.ok(colourDistance(look.skin, look.hair) > CLEAR || look.hairStyle === "bald", `${name}: hair like skin`);
    assert.ok(colourDistance(look.skin, look.top) > CLEAR, `${name}: top like skin`);
    if (!look.hat) assert.ok(colourDistance(look.hair, look.top) > CLEAR || look.hairStyle === "bald", `${name}: top like hair`);
  }
});
