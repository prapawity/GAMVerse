import assert from "node:assert/strict";
import { test } from "node:test";
import { ROWS_REPEAT, type Facing } from "../../figures/figure.js";
import { cellColour } from "../../voxelArt/artGrid.js";
import { contrastRatio } from "../colours.js";
import { GESTURES } from "../gestures.js";
import { personParts, personSpriteParts } from "../personFigure.js";
import { happyGrid, lidsGrid } from "../personHead.js";
import { EYE_COLOUR, SKIN_TONES, type PersonLook } from "../personLook.js";
import { personMoment, pictureOf, poseOf, type PersonActivity } from "../personMoment.js";
import { POSE_CLIPS } from "../personPoses.js";
import { dotsOf, placeOf, withoutLashes } from "../testing/pictures.js";
import { heldPart } from "../things/heldPart.js";
import { HAND_THINGS } from "../things/index.js";

const LOOK: PersonLook = { skin: 0xf3c49c, hair: 0x3b2a4a, hairStyle: "bald", top: 0x8d62b8, legs: 0x3c4270, shoes: 0x3a3346 };
const PARTS = personSpriteParts(LOOK), BARE = withoutLashes(PARTS, LOOK);
const FACES: readonly Facing[] = [0, 1, 3];
/** Both rows of the arc of an eye: a broken one shows less. */
const LASHES_FRONT = 10, LASHES_SIDE = 5;

/** Every picture of this activity with the eyes shut. */
function shutMoments(activity: PersonActivity, clip = POSE_CLIPS.find(({ id }) => id === (activity.motion === "stand" ? "idle" : activity.motion))!) {
  const steps = 48, seen = new Map<string, ReturnType<typeof pictureOf>["moment"]>();
  for (let i = 0; i < steps; i += 1) {
    const at = i / steps,
      { id, moment } = pictureOf(personMoment({ ...activity, stride: at, ...(activity.gesture && { gesture: { id: activity.gesture.id, elapsedS: at * clip.lengthS } }) }, activity.gesture ? 0 : at * clip.lengthS));
    if (/closed|happy/.test(poseOf(moment).eyes ?? "")) seen.set(id, moment);
  }
  return [...seen];
}
/**
 * From the front nothing may lie over the lashes, not even the thing in the hand. In profile some things are held up
 * beside the face; there the thing is left out of the picture.
 */
function brokenLashes(activity: PersonActivity, clip?: Parameters<typeof shutMoments>[1]): string[] {
  return shutMoments(activity, clip).flatMap(([id, moment]) => FACES.flatMap((facing) => {
    const pose = poseOf(moment), held = moment.thing && !(facing && activity.thing) ? heldPart(moment.thing, pose.inUse) : undefined,
      whole = dotsOf(PARTS, pose, facing, held), bare = dotsOf(BARE, pose, facing, held);
    const lashes = [...whole].filter(([place, colour]) => bare.get(place) !== colour).map(([place]) => placeOf(place)), rows = new Set(lashes.map(({ y }) => y)).size;
    return lashes.length >= (facing ? LASHES_SIDE : LASHES_FRONT) && rows >= 2 ? [] : [`${activity.motion} ${id} facing ${facing}: ${lashes.length} px in ${rows} rows`];
  }));
}

test("shut eyes show their whole lashes in every picture of every gesture, standing and seated", () => {
  const motions = ["stand", "sit", "walk"] as const;
  assert.deepEqual(GESTURES.flatMap(({ id, clip }) => motions.flatMap((motion) => brokenLashes({ motion, gesture: { id, elapsedS: 0 } }, POSE_CLIPS.find((one) => one.id === clip)))), []);
});
test("and in every blink with something in the hand", () => {
  assert.deepEqual([undefined, ...HAND_THINGS.map(({ id }) => id)].flatMap((thing) => (["stand", "sit", "sleep"] as const).flatMap((motion) => brokenLashes({ motion, thing }))), []);
});

test("the arc of a shut eye keeps both its rows, whichever row of cubes a picture loses", () => {
  for (const [name, lids] of [["closed", lidsGrid], ["happy", happyGrid]] as const) for (const sideEyes of [false, true]) {
    const grid = lids(LOOK, sideEyes ? { width: 10, depth: 22, sideEyes } : { width: 22, depth: 11, sideEyes });
    const lashAt = (y: number) => {
      const seen: string[] = [];
      for (let z = 0; z < grid.nz; z += 1) for (let x = 0; x < grid.nx; x += 1) { const cell = grid.at(x, y, z); if (cell && cellColour(cell) !== LOOK.skin) seen.push(`${x},${z}`); } return seen.join(" ");
    };
    for (let lost = 0; lost < ROWS_REPEAT; lost += 1) {
      const rows = new Set(Array.from({ length: grid.ny }, (_, y) => (y % ROWS_REPEAT === lost ? "" : lashAt(y))).filter(Boolean));
      assert.equal(rows.size, 2, `${name}, ${sideEyes ? "side" : "front"}, without the rows ${lost} of ${ROWS_REPEAT}`);
    }
  }
});

test("on every skin the eye is set off from the face, by its own colour or by a strip of white", () => {
  const CLEAR = 3;
  for (const skin of SKIN_TONES) for (const view of ["round", "front", "side"] as const) {
    const { cells } = personParts({ ...LOOK, skin }, view).find(({ joint, only }) => joint === "head" && !only)!.grid, colours = new Set(Array.from(cells, (cell) => cell & 0xffffff));
    const white = [...colours].some((colour) => colour === 0xfff4e6);
    assert.equal(white, contrastRatio(skin, EYE_COLOUR) < CLEAR, `#${skin.toString(16)} ${view}`);
  }
});
