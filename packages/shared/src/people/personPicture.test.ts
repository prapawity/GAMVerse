import assert from "node:assert/strict";
import { test } from "node:test";
import type { Facing } from "../figures/figure.js";
import { characterLook } from "./characterLooks.js";
import { GESTURES } from "./gestures.js";
import { personSprite, personSpriteParts } from "./personFigure.js";
import { personMoment, pictureOf, poseOf, type PersonActivity, type PersonMoment } from "./personMoment.js";
import { onFixedRows } from "./personPicture.js";
import type { PersonPose } from "./personPose.js";
import { poseClip } from "./personPoses.js";
import { heldPart } from "./things/heldPart.js";
import { HAND_THINGS } from "./things/index.js";

// What somebody sees on the 2D map, in pixels: these tests look at the finished pictures, never at the numbers of a pose.

const PARTS = personSpriteParts(characterLook("character-female-a")), SEEN = [0, 1, 3] as const, STANDING = { motion: "stand" } as const;
const WAYS = [STANDING, { motion: "walk", stride: 0.25 }, { motion: "walk", stride: 0.75 }, { motion: "sit" }] as const;
type Dots = Map<string, number>;
/** Every painted pixel by its place: to the right of the feet and up from them. */
function dots(pose: PersonPose, facing: Facing, thing?: string): Dots {
  const { pixels, width, footX, footY } = personSprite(PARTS, pose, facing, thing ? heldPart(thing as (typeof HAND_THINGS)[number]["id"], pose.inUse) : undefined), out: Dots = new Map();
  pixels.forEach((pixel, i) => { if (pixel) out.set(`${(i % width) - footX},${footY - Math.floor(i / width)}`, pixel); });
  return out;
}
const changed = (a: Dots, b: Dots) => [...new Set([...a.keys(), ...b.keys()])].filter((at) => a.get(at) !== b.get(at));
const upOf = (at: string) => Number(at.split(",")[1]), rightOf = (at: string) => Number(at.split(",")[0]);
const pictured = (activity: PersonActivity, timeS = 0) => pictureOf(personMoment(activity, timeS)).moment;
const drawn = (moment: PersonMoment, facing: Facing) => dots(poseOf(moment), facing, moment.thing);
const during = (id: string, part: number) => {
  // A raised hand is a sign of the meeting, not a gesture of the menu.
  if (id === "raise-hand") return pictured({ ...STANDING, handRaised: true }, part * poseClip(id)!.lengthS);
  const at = (elapsedS: number) => pictured({ ...STANDING, gesture: { id, elapsedS } });
  return at(part * at(0.01).upper!.clip.lengthS + 1e-6);
};
/** All pictures of a gesture, each one once. */
const picturesOf = (id: string) => [...new Map(Array.from({ length: 48 }, (_, i) => during(id, (i + 0.5) / 48)).map((moment) => [pictureOf(moment).id, moment])).values()];

test("the rows that a picture loses stay the same at every height, and the place in the picture too", () => {
  for (const facing of [0, 1, 2, 3] as const) for (let y = -6; y < 12; y += 1) {
    const [x1, y1, z1] = onFixedRows([2, y, 3], facing, 5), toward = [z1 - 3, 2 - x1, 3 - z1, x1 - 2][facing]!;
    assert.equal((y1 + 5) % 4, 0);
    assert.ok(Math.abs((y1 - y) * 0.75 - toward) <= 0.5, `facing ${facing}, height ${y}`);
  }
});

test("a thing in the hand never changes the face: happy eyes keep every pixel", () => {
  const wrong: string[] = [], eyes = (pose: PersonPose, facing: Facing, thing?: string) => { const happy = dots({ ...pose, eyes: "happy" }, facing, thing); return changed(happy, dots({ ...pose, eyes: "open" }, facing, thing)).map((at) => `${upOf(at)}:${happy.get(at)}`).join(); };
  for (const way of WAYS) for (const facing of SEEN) {
    const free = eyes(poseOf(pictured(way)), facing);
    assert.ok(free.length > 0);
    for (const { id } of HAND_THINGS) if (eyes(poseOf(pictured({ ...way, thing: id })), facing, id) !== free) wrong.push(`${id}, ${way.motion}, facing ${facing}`);
  }
  assert.deepEqual(wrong, []);
});

test("whatever hangs lowest, the face loses the same rows", () => {
  const eyesOf = (pose: PersonPose, facing: Facing) => { const happy = dots({ ...pose, eyes: "happy" }, facing); return changed(happy, dots({ ...pose, eyes: "open" }, facing)).map((at) => `${at}:${happy.get(at)}`).join(); };
  for (const facing of SEEN) for (let lower = 0; lower < 8; lower += 1) assert.equal(eyesOf({ foreR: { shift: [0, -9 - lower, 0] } }, facing), eyesOf({}, facing), `a hand ${lower} cubes below the floor, facing ${facing}`);
});

test("every gesture moves: two of its pictures differ by 40 pixels, from the front and from both sides", () => {
  const CLEAR_PX = 40, wrong: string[] = [];
  for (const { id } of GESTURES) for (const facing of SEEN) {
    const pictures = picturesOf(id).map((moment) => drawn(moment, facing));
    const most = Math.max(...pictures.flatMap((one, i) => pictures.slice(i + 1).map((other) => changed(one, other).length)));
    if (most < CLEAR_PX) wrong.push(`${id}, facing ${facing}: ${most} pixels in ${pictures.length} pictures`);
  }
  assert.deepEqual(wrong, []);
});

test("what a gesture uses is seen in each of its pictures, from the front and from both sides", () => {
  const CLEAR_PX = 40, wrong: string[] = [];
  for (const { id, thing } of GESTURES) if (thing) for (const moment of picturesOf(id)) for (const facing of SEEN) {
    const pose = poseOf(moment), seen = changed(dots(pose, facing, moment.thing), dots(pose, facing)).length;
    if (seen < CLEAR_PX) wrong.push(`${id} with ${moment.thing}, facing ${facing}: ${seen} pixels`);
  }
  assert.deepEqual(wrong, []);
});

test("no thing hangs lower than the soles, from any side", () => {
  // The line around a figure is one pixel.
  const LINE_PX = 1, wrong: string[] = [], lowest = (picture: Dots) => Math.min(...[...picture.keys()].map(upOf));
  for (const way of WAYS) for (const facing of [0, 1, 2, 3] as const) {
    const soles = lowest(drawn(pictured(way), facing));
    for (const { id } of HAND_THINGS) { const low = lowest(drawn(pictured({ ...way, thing: id }), facing)); if (low < soles - LINE_PX) wrong.push(`${id}, ${way.motion}, facing ${facing}: ${soles - low} pixels below the soles`); }
  }
  assert.deepEqual(wrong, []);
});

test("raised hands stand above the hair, and before the face from the side", () => {
  const wrong: string[] = [], furthest = (picture: Dots, of: (at: string) => number) => Math.max(...[...picture.keys()].map(of));
  for (const [id, above] of [["raise-hand", 5], ["cheer", 2]] as const) for (const facing of SEEN) {
    const over = Math.max(...picturesOf(id).map((moment) => furthest(drawn(moment, facing), upOf))) - furthest(drawn(pictured(STANDING), facing), upOf);
    if (over < above) wrong.push(`${id}, facing ${facing}: ${over} pixels above the hair`);
  }
  for (const id of ["raise-hand", "wave", "cheer"]) for (const facing of [1, 3] as const) {
    const ahead = (at: string) => rightOf(at) * (facing === 1 ? 1 : -1), before = furthest(drawn(during(id, 0.5), facing), ahead) - furthest(drawn(pictured(STANDING), facing), ahead);
    if (before < 4) wrong.push(`${id}, facing ${facing}: ${before} pixels before the face`);
  }
  assert.deepEqual(wrong, []);
});

test("hands pressed together show before the chin", () => {
  const CHIN = 10, HAND_PX = 12;
  for (const facing of SEEN) {
    const pose = poseOf(during("wai", 0.5)), hands = changed(dots(pose, facing), dots({ ...pose, pressed: false }, facing)).filter((at) => Math.abs(upOf(at) - CHIN) <= 4);
    assert.ok(pose.pressed && hands.length >= HAND_PX, `facing ${facing}: ${hands.length} pixels`);
  }
});

test("hands that clap open by eight pixels", () => {
  const APART_PX = 8, HANDS = 0xf3c49c, parts = personSpriteParts({ skin: HANDS, hair: 0x3b2a4a, hairStyle: "short", top: 0x263a75, legs: 0x263a75, shoes: 0x3a3346 });
  const isSkin = (pixel: number) => [16, 8, 0].every((shift) => Math.abs(((pixel >> shift) & 255) - ((HANDS >> shift) & 255)) < 70);
  /** Free pixels between the two hands, below the chin and above the shoes. */
  const apart = picturesOf("clap").map((moment) => { const { pixels, width, footX, footY } = personSprite(parts, poseOf(moment), 0), row = Array.from(pixels, (pixel, i) => ({ pixel, x: (i % width) - footX, up: footY - Math.floor(i / width) })).filter(({ pixel, up }) => up > 0 && up < 7 && isSkin(pixel)).map(({ x }) => x); return Math.min(...row.filter((x) => x >= 0)) - Math.max(...row.filter((x) => x < 0)) - 1; });
  assert.ok(Math.max(...apart) >= APART_PX && Math.min(...apart) <= 0, apart.join());
});
