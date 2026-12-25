import assert from "node:assert/strict";
import { test } from "node:test";
import { assembled, type Facing } from "../../figures/figure.js";
import { personSprite, personSpriteParts, placePerson } from "../personFigure.js";
import { HOLDS } from "../personHolds.js";
import type { PersonLook } from "../personLook.js";
import { personMoment, pictureOf, poseOf } from "../personMoment.js";
import type { PersonPose } from "../personPose.js";
import { heldInView, heldPart, type HeldPart } from "./heldPart.js";
import { HAND_THINGS, isHandThingId, THING_GROUPS, thingSprite, type HandThingId } from "./index.js";

const LOOK: PersonLook = { skin: 0xf3c49c, hair: 0x3b2a4a, hairStyle: "short", top: 0x8d62b8, legs: 0x3c4270, shoes: 0x3a3346 };
const PARTS = personSpriteParts(LOOK), THAI = /[\u0e00-\u0e7f]/;
const WAYS = [{ motion: "stand" }, { motion: "walk", stride: 0.25 }, { motion: "walk", stride: 0.75 }, { motion: "sit" }] as const;
const posed = (thing: HandThingId, way: (typeof WAYS)[number]) => poseOf(pictureOf(personMoment({ ...way, thing }, 0)).moment);

/** The pixels that change between two faces: that part of the face as it is seen. */
function faceSeen(pose: PersonPose, facing: Facing, held: HeldPart | undefined, one: Partial<PersonPose>, other: Partial<PersonPose>): number {
  const [a, b] = [one, other].map((face) => { const { pixels, width, footX, footY } = personSprite(PARTS, { ...pose, ...face }, facing, held); return new Map(Array.from(pixels, (pixel, i) => [`${(i % width) - footX},${Math.floor(i / width) - footY}`, pixel] as const)); }) as [Map<string, number>, Map<string, number>];
  return [...a].filter(([at, pixel]) => (b.get(at) ?? 0) !== pixel).length;
}
const EYES = [{ eyes: "wide", mouth: false }, { eyes: "closed", mouth: false }] as const, MOUTH = [{ eyes: "open", mouth: true }, { eyes: "open", mouth: false }] as const;

test("things have ids of their own, both names, a group and a way to be held", () => {
  assert.ok(HAND_THINGS.length >= 40);
  assert.equal(new Set(HAND_THINGS.map(({ id }) => id)).size, HAND_THINGS.length);
  for (const { id, name, group, hold } of HAND_THINGS) {
    assert.match(id, /^[a-z]+(-[a-z]+)*$/);
    assert.ok(name.en && THAI.test(name.th), id);
    assert.ok(THING_GROUPS.includes(group) && hold in HOLDS, id);
  }
  assert.deepEqual(THING_GROUPS.filter((group) => !HAND_THINGS.some((one) => one.group === group)), [], "no empty group in the menu");
});

test("only ids from the list are accepted", () => {
  for (const { id } of HAND_THINGS) assert.ok(isHandThingId(id));
  for (const wrong of ["", "sword", "Coffee", "coffee ", "constructor", "__proto__", 3, null, undefined, {}, ["coffee"]]) assert.equal(isHandThingId(wrong), false, String(wrong));
});

test("no thing hides eyes or mouth, however it is carried, from the front and from both sides", () => {
  const wrong: string[] = [];
  for (const way of WAYS) for (const facing of [0, 1, 3] as const) for (const [what, [one, other]] of [["eyes", EYES], ["mouth", MOUTH]] as const) {
    const free = faceSeen(poseOf(pictureOf(personMoment(way, 0)).moment), facing, undefined, one, other);
    for (const { id } of HAND_THINGS) {
      const seen = faceSeen(posed(id, way), facing, heldPart(id), one, other);
      if (seen < free) wrong.push(`${id}, ${way.motion}, facing ${facing}: ${seen} of ${free} pixels of the ${what} are left`);
    }
  }
  assert.deepEqual(wrong, []);
});

test("every thing can be seen in the hand and stays above the floor", () => {
  for (const { id } of HAND_THINGS) for (const way of WAYS) {
    const pose = posed(id, way), part = heldPart(id);
    for (const facing of [0, 1, 3] as const) assert.notDeepEqual(personSprite(PARTS, pose, facing, part).pixels, personSprite(PARTS, pose, facing).pixels, `${id}, facing ${facing}`);
    if (way.motion !== "sit") assert.ok(assembled([part], placePerson(pose, true)).y <= 0, `${id} goes through the floor, ${way.motion}`);
  }
});

test("the palm lies in the thing or touches it", () => {
  for (const { id } of HAND_THINGS) for (const inUse of [false, true]) {
    const { grid, corner } = heldPart(id, inUse), TOUCH = 1;
    [grid.nx, grid.ny, grid.nz].forEach((size, axis) => assert.ok(corner[axis]! <= TOUCH && corner[axis]! + size >= -TOUCH, `${id} floats beside the hand`));
  }
});

test("how a thing is held changes the arms while people stand, walk and sit", () => {
  const arms = (thing: HandThingId | undefined, way: (typeof WAYS)[number]) => { const { armL, armR, foreL, foreR } = poseOf(personMoment({ ...way, ...(thing && { thing }) }, 0)); return JSON.stringify([armL, armR, foreL, foreR]); };
  for (const hold of Object.keys(HOLDS)) {
    const thing = HAND_THINGS.find((one) => one.hold === hold)!.id;
    for (const way of WAYS) assert.notEqual(arms(thing, way), arms(undefined, way), `${hold}, ${way.motion}`);
  }
  for (const way of WAYS) assert.equal(new Set(["coffee", "umbrella", "briefcase", "box", "broom", "umbrella-open", "guitar"].map((id) => arms(id as HandThingId, way))).size, Object.keys(HOLDS).length, `every hold is another pose, ${way.motion}`);
});

test("each thing is another picture with another name", () => {
  const ids = HAND_THINGS.map(({ id }) => pictureOf(personMoment({ motion: "stand", thing: id }, 0)).id);
  assert.equal(new Set([...ids, pictureOf(personMoment({ motion: "stand" }, 0)).id]).size, HAND_THINGS.length + 1);
  assert.equal(new Set(HAND_THINGS.map(({ id }) => Array.from(thingSprite(id).pixels).join())).size, HAND_THINGS.length, "no two buttons look alike");
});

test("writing is never mirrored and always turned to the viewer", () => {
  for (const { id } of HAND_THINGS.filter((one) => "written" in one && one.written)) for (const facing of [0, 1, 2, 3] as const) {
    const shape = (grid: HeldPart["grid"]) => { const front: number[] = []; for (let y = 0; y < grid.ny; y += 1) for (let x = 0; x < grid.nx; x += 1) { let z = grid.nz - 1; while (z > 0 && !grid.at(x, y, z)) z -= 1; front.push(grid.at(x, y, z) & 0xffffff); } return front; };
    // The camera sees the figure turned by its facing, so the thing turned the same way must be the original.
    assert.deepEqual(shape(heldInView(heldPart(id), facing).part.grid.turned(facing)), shape((heldPart(id)[facing % 2 ? "side" : "front"] ?? heldPart(id)).grid), `${id}, facing ${facing}`);
  }
});
