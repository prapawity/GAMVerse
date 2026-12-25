import assert from "node:assert/strict";
import { test } from "node:test";
import type { Facing } from "../../figures/figure.js";
import { KENNEY_CHARACTER_IDS } from "../../index.js";
import { characterLook, colourDistance } from "../characterLooks.js";
import { shownEyes } from "../head/shownEyes.js";
import { personSprite, personSpriteParts } from "../personFigure.js";
import { faceThings } from "../personLook.js";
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

test("no two office people look alike on the map", () => {
  const LEAST_SHARE = 0.2, VISIBLY = 60;
  const pictures = PEOPLE.map(([, { name, look }]) => { const { pixels, width, footX, footY } = personSprite(personSpriteParts(look), {}, 0), dots = new Map<number, number>(); pixels.forEach((pixel, i) => { if (pixel) dots.set((Math.floor(i / width) - footY + 100) * 1000 + (i % width) - footX + 100, pixel & 0xffffff); }); return { name, dots }; });
  pictures.forEach((a, i) => pictures.slice(i + 1).forEach((b) => {
    let differ = 0;
    for (const [place, colour] of a.dots) { const other = b.dots.get(place); if (other === undefined || colourDistance(colour, other) > VISIBLY) differ += 1; }
    assert.ok(differ / a.dots.size > LEAST_SHARE, `${a.name} and ${b.name} differ in only ${((differ / a.dots.size) * 100).toFixed(0)}% of the picture`);
  }));
});
