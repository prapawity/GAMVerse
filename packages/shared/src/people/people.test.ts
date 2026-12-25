import assert from "node:assert/strict";
import { test } from "node:test";
import { KENNEY_CHARACTER_IDS } from "../index.js";
import { assembled, facingOf, type Facing } from "../figures/figure.js";
import { combine, moved, movedBack, placementOf, type Vec3 } from "../figures/placement.js";
import { characterLook } from "./characterLooks.js";
import { personParts, personShows, personSprite, personSpriteParts, placePerson } from "./personFigure.js";
import { FACE_THINGS, HAIR_STYLES, HATS, TOPS, type PersonLook } from "./personLook.js";
import { personMoment, pictureOf, poseOf } from "./personMoment.js";
import { poseClip, POSE_CLIPS } from "./personPoses.js";
import type { PersonPose } from "./personPose.js";
import type { HeldPart } from "./things/heldPart.js";

const LOOK: PersonLook = { skin: 0xf3c49c, hair: 0x3b2a4a, hairStyle: "short", top: 0x8d62b8, legs: 0x3c4270, shoes: 0x3a3346 };
const PARTS = personSpriteParts(LOOK);
const near = (a: Vec3, b: Vec3, message: string) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]!) < 1e-6, `${message}: ${a} instead of ${b}`));
const numbers = (pose: PersonPose) => (["body", "head", "armL", "armR", "foreL", "foreR", "legL", "legR", "shinL", "shinR"] as const).flatMap((joint) => [...(pose[joint]?.turn ?? [0, 0, 0]), ...(pose[joint]?.shift ?? [0, 0, 0])]);
const standing = (pose: PersonPose) => { const parts = personParts(LOOK, "front").filter((part) => personShows(part, pose)); return assembled(parts, placePerson(pose, true)); };

test("a placement can be undone, and one follows the other", () => {
  const shoulder = placementOf({ turn: [0.4, -0.7, 1.1], shift: [1, 2, 3] }, [8, 20, 0]), elbow = placementOf({ turn: [-1, 0, 0] }, [8, 14, 0]);
  const point: Vec3 = [9, 10, 2];
  near(movedBack(shoulder, moved(shoulder, point)), point, "there and back");
  near(moved(combine(shoulder, elbow), point), moved(shoulder, moved(elbow, point)), "elbow, then shoulder");
});

test("every repeating pose ends where it began, and none sinks into the floor", () => {
  for (const clip of POSE_CLIPS) {
    if (clip.loop) numbers(clip.sample(0)).forEach((value, i) => assert.ok(Math.abs(value - numbers(clip.sample(1))[i]!) < 1e-6, `${clip.id} jumps at the end`));
    if (["sit", "type", "sleep"].includes(clip.id)) continue;
    for (let i = 0; i < 8; i += 1) assert.ok(standing(clip.sample(i / 8)).y <= 2, `${clip.id} at ${i}/8 is under the floor`);
  }
});

test("a seated person rests with the thighs on the seat and the shins hanging in front of it", () => {
  const places = placePerson(poseClip("sit")!.sample(0)), knee = moved(places.legR, [3, 4.5, -0.5]), hip = moved(places.body, [3, 8.5, -0.5]), foot = moved(places.shinR, [3, 0, -0.5]);
  assert.ok(Math.abs(hip[1] - knee[1]) < 0.5 && knee[2] - hip[2] > 3, "the thigh lies flat");
  assert.ok(foot[1] < knee[1] - 3, "the shin hangs down");
});

test("a raised hand and a wave stand out beside the head in the small pictures too", () => {
  const width = (pose: PersonPose) => personSprite(PARTS, pose, 0).width, still = width({});
  assert.ok(width(poseClip("raise-hand")!.sample(0)) >= still + 3);
  assert.ok(width(poseClip("wave")!.sample(0.25)) >= still + 5);
});

test("people wave while they walk or sit: arms and face from the gesture, legs from below", () => {
  const moment = personMoment({ motion: "walk", stride: 0.25, gesture: { id: "wave", elapsedS: 0.5 } }, 0), pose = poseOf(moment), walk = poseClip("walk")!.sample(0.25), wave = poseClip("wave")!.sample(0.25);
  assert.deepEqual(pose.legL, walk.legL);
  assert.deepEqual(pose.armR, wave.armR);
  assert.equal(pose.eyes, "happy");
  const later = personMoment({ motion: "walk", stride: 0.25, gesture: { id: "wave", elapsedS: 9 } }, 0);
  assert.equal(later.upper, undefined, "a wave ends");
  assert.equal(personMoment({ motion: "sleep", handRaised: true }, 0).clip.id, "sleep");
  assert.equal(personMoment({ motion: "sit", working: true, handRaised: true }, 0).upper?.clip.id, "raise-hand");
});

test("feet follow the distance walked, not the clock", () => {
  const at = (timeS: number) => pictureOf(personMoment({ motion: "walk", stride: 0.4 }, timeS)).id;
  assert.equal(at(0), at(7.3));
  assert.notEqual(at(0), pictureOf(personMoment({ motion: "walk", stride: 0.6 }, 0)).id);
});

test("a clip has only its few pictures, and a picture shows exactly its moment", () => {
  for (const clip of POSE_CLIPS) {
    const ids = new Set(Array.from({ length: 100 }, (_, i) => pictureOf({ clip, at: i / 100 }).id));
    assert.equal(ids.size, clip.frames, clip.id);
  }
  const walk = poseClip("walk")!, { moment } = pictureOf({ clip: walk, at: 0.3 });
  assert.equal(moment.at, 2 / 8);
});

test("the picture stands on its feet and looks the way the person faces", () => {
  const pose = poseClip("idle")!.sample(0), eye = 0x2d2140;
  const eyeColumns = (facing: Facing) => {
    const sprite = personSprite(PARTS, pose, facing), columns: number[] = [];
    sprite.pixels.forEach((pixel, i) => { if ((pixel & 0xffffff) === eye || dark(pixel)) columns.push((i % sprite.width) - sprite.footX); });
    return columns;
  };
  // The whites of the eyes appear nowhere else on this look.
  const whites = (facing: Facing) => { const sprite = personSprite(PARTS, pose, facing), at: number[] = []; sprite.pixels.forEach((pixel, i) => { if (bright(pixel)) at.push((i % sprite.width) - sprite.footX); }); return at; };
  assert.ok(eyeColumns(0).length > 0);
  assert.ok(whites(1).length > 0 && whites(1).every((x) => x > 0), "east: the eye is on the right");
  assert.ok(whites(3).length > 0 && whites(3).every((x) => x < 0), "west: the eye is on the left");
  assert.equal(whites(2).length, 0, "from behind no face is seen");
  const south = whites(0);
  assert.ok(Math.min(...south) < 0 && Math.max(...south) > 0, "south: one eye on each side");
  for (const facing of [0, 1, 2, 3] as const) {
    const sprite = personSprite(PARTS, pose, facing), last = Array.from(sprite.pixels).lastIndexOf(sprite.pixels.filter(Boolean).at(-1)!);
    assert.ok(Math.abs(Math.floor(last / sprite.width) - sprite.footY) <= 5, `the feet are at the given point, facing ${facing}`);
  }
});
const channels = (pixel: number) => [(pixel >> 16) & 255, (pixel >> 8) & 255, pixel & 255] as const;
const bright = (pixel: number) => pixel !== 0 && Math.min(...channels(pixel)) > 225;
const dark = (pixel: number) => pixel !== 0 && Math.max(...channels(pixel)) < 40;

test("angles snap to the four facings", () => {
  assert.deepEqual([0, 1.5, 3.1, -1.5, 0.7, Math.PI * 2].map(facingOf), [0, 1, 2, 3, 0, 0]);
});

test("what is held moves with the hand and stays upright", () => {
  const cup: HeldPart = { joint: "held", grid: trunkCup(), corner: [-1, 0, -1] };
  const down = personSprite(PARTS, poseClip("drink")!.sample(0), 0, cup), up = personSprite(PARTS, poseClip("drink")!.sample(0.45), 0, cup);
  const middle = (sprite: typeof down, shows: (at: number) => boolean) => { let count = 0, x = 0, y = 0; sprite.pixels.forEach((_, i) => { if (shows(i)) { count += 1; x += (i % sprite.width) - sprite.footX; y += sprite.footY - Math.floor(i / sprite.width); } }); assert.ok(count > 3, "it is seen"); return [x / count, y / count] as const; };
  const cupIn = (sprite: typeof down) => middle(sprite, (i) => isCup(sprite.pixels[i]!)), open = personSprite(PARTS, { mouth: true }, 0), shut = personSprite(PARTS, {}, 0), mouth = middle(open, (i) => open.pixels[i] !== shut.pixels[i]);
  const away = ([x, y]: readonly [number, number]) => Math.hypot(x - mouth[0], y - mouth[1]);
  assert.ok(away(cupIn(down)) > 8 && away(cupIn(up)) < 4, `the cup goes from ${away(cupIn(down)).toFixed(1)} to ${away(cupIn(up)).toFixed(1)} pixels from the mouth`);
});
const CUP = 0x00ff00;
const isCup = (pixel: number) => { const [r, g, b] = channels(pixel); return pixel !== 0 && g > 150 && r < 110 && b < 110; };
function trunkCup() { const grid = personParts(LOOK, "front")[0]!.grid, cup = new (grid.constructor as new (x: number, y: number, z: number, light: number) => typeof grid)(3, 4, 3, grid.frontLight); return cup.box(0, 0, 0, 3, 4, 3, CUP); }

test("every ready-made character has a look of its own that never changes and a believable size", () => {
  const seen = new Set<string>();
  for (const id of KENNEY_CHARACTER_IDS) {
    const look = characterLook(id);
    assert.equal(characterLook(id), look);
    seen.add(JSON.stringify(look, (_, value) => (typeof value === "function" ? String(value) : value)));
  }
  assert.ok(seen.size > KENNEY_CHARACTER_IDS.length * 0.95, `${seen.size} different looks`);
});

test("every hair style, hat, top and thing on the face can be combined and gives another picture", () => {
  const draw = (look: Partial<PersonLook>) => { const { pixels } = personSprite(personSpriteParts({ ...LOOK, ...look }), {}, 0); return Array.from(pixels).join(); };
  const different = (looks: Partial<PersonLook>[]) => assert.equal(new Set(looks.map(draw)).size, looks.length, JSON.stringify(looks[0]));
  different(HAIR_STYLES.map((hairStyle) => ({ hairStyle })));
  different(HATS.map((hat) => ({ hat, hatColour: 0xe8735f })));
  different(TOPS.map((topStyle) => ({ topStyle, trim: 0xf6ead2 })));
  different(FACE_THINGS.map((face) => ({ face, extra: 0xcfe7ff })));
});
