import assert from "node:assert/strict";
import { test } from "node:test";
import { KENNEY_CHARACTER_IDS } from "../../index.js";
import { characterLook } from "../characterLooks.js";
import { personParts, personSprite, personSpriteParts } from "../personFigure.js";
import type { PersonLook } from "../personLook.js";
import { poseClip } from "../personPoses.js";
import { CAST, CAST_GUILDS } from "./cast.js";

const IDS = Object.keys(CAST), STANDING = poseClip("idle")!.sample(0);
/** No look uses this green, so every such pixel is an eye. */
const EYE = 0x00ff00;
const eyePixels = (look: PersonLook, facing: 0 | 1 | 3) => personSprite(personSpriteParts({ ...look, eyes: EYE }), STANDING, facing).pixels.reduce((sum, pixel) => sum + (((pixel >> 8) & 255) > 150 && ((pixel >> 16) & 255) < 90 && (pixel & 255) < 90 && pixel !== 0 ? 1 : 0), 0);
const BARE: PersonLook = { skin: 0xf3c49c, hair: 0x3b2a4a, hairStyle: "bald", top: 0x8d62b8, legs: 0x3c4270, shoes: 0x3a3346 };
/** Share of the eyes that hair, hats, glasses and beards must leave free. */
const EYES_FREE_FRONT = 0.7, EYES_FREE_SIDE = 0.6;

test("the cast has a member for every id of its three families, each with a name of its own", () => {
  assert.deepEqual([...IDS].sort(), KENNEY_CHARACTER_IDS.filter((id) => /^character-(hero|anime|aot)-/.test(id)).sort());
  assert.equal(new Set(IDS.map((id) => CAST[id]!.name)).size, IDS.length);
  for (const [guild, members] of CAST_GUILDS) assert.equal(Object.keys(members).length, 10, guild);
  for (const id of IDS) assert.equal(characterLook(id), CAST[id]!.look, id);
});

test("nobody's eyes are hidden by hair, hat or costume, from the front and from both sides", () => {
  const free = { 0: eyePixels(BARE, 0), 1: eyePixels(BARE, 1), 3: eyePixels(BARE, 3) };
  assert.ok(free[0] > 0 && free[1] > 0 && free[3] > 0);
  const hidden = IDS.flatMap((id) => ([0, 1, 3] as const).flatMap((facing) => { const share = eyePixels(CAST[id]!.look, facing) / free[facing]; return share < (facing === 0 ? EYES_FREE_FRONT : EYES_FREE_SIDE) ? [`${CAST[id]!.name} facing ${facing}: ${Math.round(share * 100)} %`] : []; }));
  assert.deepEqual(hidden, []);
});

test("every member of the cast is a picture of its own from the front and from behind", () => {
  for (const facing of [0, 2] as const) assert.equal(new Set(IDS.map((id) => Array.from(personSprite(personSpriteParts(CAST[id]!.look), STANDING, facing).pixels).join())).size, IDS.length, `facing ${facing}`);
});

test("costumes fit into their grids: nothing is cut off at the edge", () => {
  for (const id of IDS) for (const view of ["front", "side", "round"] as const) for (const { joint, grid } of personParts(CAST[id]!.look, view)) {
    if (joint !== "head" && joint !== "body") continue;
    let cut = 0;
    for (let y = 0; y < grid.ny; y += 1) for (let z = 0; z < grid.nz; z += 1) cut += (grid.at(0, y, z) ? 1 : 0) + (grid.at(grid.nx - 1, y, z) ? 1 : 0);
    for (let x = 0; x < grid.nx; x += 1) for (let z = 0; z < grid.nz; z += 1) cut += grid.at(x, grid.ny - 1, z) ? 1 : 0;
    assert.equal(cut, 0, `${CAST[id]!.name}: ${joint} in the ${view} view`);
  }
});
