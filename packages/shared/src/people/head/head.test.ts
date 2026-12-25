import assert from "node:assert/strict";
import { test } from "node:test";
import { cellColour } from "../../voxelArt/artGrid.js";
import type { Facing } from "../../figures/figure.js";
import { headGrid, type HeadShape } from "../personHead.js";
import { personSprite, personSpriteParts } from "../personFigure.js";
import { HAIR_STYLES, HATS, type PersonLook } from "../personLook.js";
import { dotsOf, placeOf, shownEyes } from "../testing/pictures.js";

const SKIN = 0xf3c49c, HAIR = 0x2f86d0;
const LOOK: PersonLook = { skin: SKIN, hair: HAIR, hairStyle: "short", top: 0x8d62b8, legs: 0x3c4270, shoes: 0x3a3346 };
const ROUND: HeadShape = { width: 22, depth: 18, sideEyes: false }, SIDE: HeadShape = { width: 10, depth: 22, sideEyes: true };
/** Height of the chin in the grid of a head. */
const CHIN = 10;

test("no hair style hangs into the eyes, seen from the front or the side", () => {
  for (const hairStyle of HAIR_STYLES) for (const facing of [0, 1, 3] as Facing[]) {
    const share = shownEyes({ ...LOOK, hairStyle }, facing);
    assert.ok(share > 0.75, `${hairStyle} facing ${facing}: ${(share * 100).toFixed(0)}% of the eyes are seen`);
  }
});

test("no hat covers the eyes, although the view comes from above", () => {
  for (const hat of HATS) for (const facing of [0, 1, 3] as Facing[]) {
    const share = shownEyes({ ...LOOK, hat, hatColour: 0xe8735f }, facing);
    assert.ok(share > 0.75, `${hat} facing ${facing}: ${(share * 100).toFixed(0)}% of the eyes are seen`);
  }
});

test("hair covers the back of the head without bald spots, except where that is the style", () => {
  for (const hairStyle of HAIR_STYLES) {
    if (hairStyle === "bald" || hairStyle === "wreath") continue;
    for (const shape of [ROUND, SIDE]) {
      const grid = headGrid({ ...LOOK, hairStyle }, shape);
      const fromBehind = (x: number, y: number) => { for (let z = 0; z < grid.nz; z += 1) { const cell = grid.at(x, y, z); if (cell) return cellColour(cell); } return null; };
      for (let above = 12; above < 22; above += 1) for (let x = 0; x < grid.nx; x += 1) assert.notEqual(fromBehind(x, CHIN + above), SKIN, `${hairStyle}: skin in column ${x}, ${above} cubes above the chin`);
    }
  }
});

test("a head stays as large and in the same place when somebody turns", () => {
  const parts = personSpriteParts({ ...LOOK, hairStyle: "bald" }), HEAD_ROWS = 16;
  /** From the front and from behind the ears stand out, a pixel on each side. */
  const MOST = { top: 1, wide: 2 };
  const outline = (facing: Facing) => {
    const places = [...dotsOf(parts, {}, facing).keys()].map(placeOf), top = Math.min(...places.map(({ y }) => y)), xs = places.filter(({ y }) => y < top + HEAD_ROWS).map(({ x }) => x);
    return { top, wide: Math.max(...xs) - Math.min(...xs) + 1 };
  };
  const front = outline(0);
  for (const facing of [1, 2, 3] as Facing[]) for (const [what, size] of Object.entries(outline(facing)) as ["top" | "wide", number][])
    assert.ok(Math.abs(size - front[what]) <= MOST[what], `${what} facing ${facing}: ${size} instead of ${front[what]}`);
});

test("a hat leaves only the hair that hangs down", () => {
  const top = (look: Partial<PersonLook>) => { const sprite = personSprite(personSpriteParts({ ...LOOK, ...look }), {}, 0); return sprite.footY; };
  assert.ok(top({ hairStyle: "bun" }) > top({ hairStyle: "short" }) + 3, "a bun stands up");
  assert.equal(top({ hairStyle: "bun", hat: "cap" }), top({ hairStyle: "short", hat: "cap" }), "but not through a hat");
});
