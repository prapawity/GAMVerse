import assert from "node:assert/strict";
import { test } from "node:test";
import { KENNEY_PET_IDS } from "../index.js";
import { assembled, type Facing } from "../figures/figure.js";
import { moved } from "../figures/placement.js";
import { ART_VOXELS_PER_M } from "../voxelArt/artGrid.js";
import { PET_CLIP_IDS, PET_CLIPS, type PetClipId } from "./petClips.js";
import { buildPet, petPoseOf, petShows, petSprite, petSpriteParts, placePet, type PetFigure } from "./petFigure.js";
import { PET_PLANS } from "./petLook.js";
import { PET_IDS, petLook } from "./petLooks.js";
import { petClipAt, petFrame } from "./petMoment.js";
import { PET_JOINTS, type PetPose } from "./petPose.js";

/** A pet beside a person of 1.4 m: big enough to see its face, small enough to fit beside its owner. */
const HEIGHT_M = { least: 0.4, most: 0.85 } as const, WIDEST_M = 1.1;
/** A paw may dip this far below the floor while it swings, and stand this far above it. */
const FLOOR_SLACK = 2;
const BUILD_MS = 8;

const PETS = KENNEY_PET_IDS.map((id) => [id, buildPet(petLook(id), "round")] as const);
/** Size of the posed pet, and where its lowest cube is, in cubes. */
function posed(figure: PetFigure, pose: PetPose) {
  const { grid, y } = assembled<string>(figure.parts.filter((part) => petShows(part, pose)), placePet(figure, pose));
  return { wide: Math.max(grid.nx, grid.nz), low: -y, high: grid.ny - y };
}
const numbers = (pose: PetPose) => PET_JOINTS.flatMap((joint) => [...(pose[joint]?.turn ?? [0, 0, 0]), ...(pose[joint]?.shift ?? [0, 0, 0])]);
/** The shine in an eye, in the light of the picture. */
const whitish = (pixel: number) => [16, 8, 0].every((shift) => ((pixel >> shift) & 255) > 222);
const rests = (clip: PetClipId) => clip === "sit" || clip === "sleep";

test("every pet that can be chosen has a look of its own, and all body plans are used", () => {
  assert.deepEqual([...PET_IDS].sort(), [...KENNEY_PET_IDS].sort());
  assert.deepEqual(new Set(KENNEY_PET_IDS.map((id) => petLook(id).plan)), new Set(PET_PLANS));
  assert.equal(petLook("a-pet-of-long-ago"), petLook("animal-dog"));
  const pictures = new Set(KENNEY_PET_IDS.map((id) => { const { width, pixels } = petSprite(petSpriteParts(petLook(id)), {}, 0); return `${width}:${pixels.join()}`; }));
  assert.equal(pictures.size, KENNEY_PET_IDS.length, "no two pets look the same");
});

test("pets have a believable size, and stand on the floor or float just above it", () => {
  for (const [id, figure] of PETS) {
    const { wide, low, high } = posed(figure, {}), tall = high / ART_VOXELS_PER_M;
    assert.ok(tall >= HEIGHT_M.least && tall <= HEIGHT_M.most, `${id} reaches ${tall.toFixed(2)} m`);
    assert.ok(wide / ART_VOXELS_PER_M <= WIDEST_M, `${id} is ${(wide / ART_VOXELS_PER_M).toFixed(2)} m wide`);
    const floats = ["fish", "flyer"].includes(figure.look.plan) || Boolean(figure.look.hover);
    assert.ok(floats ? low >= 1 && low <= 8 : low === 0, `${id} has its lowest cube at ${low}`);
  }
});

test("every clip ends where it began, and no pose sinks into the floor", () => {
  for (const [id, figure] of PETS) for (const clip of PET_CLIP_IDS) {
    const end = numbers(petPoseOf(figure, clip, 1));
    numbers(petPoseOf(figure, clip, 0)).forEach((value, i) => assert.ok(Math.abs(value - end[i]!) < 1e-6, `${id}: ${clip} jumps at the end`));
    for (const at of rests(clip) ? [0] : [0, 0.25, 0.75]) {
      const { low } = posed(figure, petPoseOf(figure, clip, at));
      assert.ok(low >= -FLOOR_SLACK, `${id}: ${clip} at ${at} is ${-low} cubes under the floor`);
      if (rests(clip) && figure.look.plan !== "fish") assert.ok(low <= FLOOR_SLACK, `${id}: ${clip} hangs ${low} cubes over the floor`);
    }
  }
});

test("a sleeping pet lies lower than a standing one and shuts its eyes; a happy one leaves the floor", () => {
  for (const [id, figure] of PETS) {
    const standing = posed(figure, {}), asleep = petPoseOf(figure, "sleep", 0), jump = petPoseOf(figure, "happy", 0.5);
    const joint = figure.skeleton.head ? "head" : "body", face = (pose: PetPose) => moved(placePet(figure, pose)[joint]!, figure.skeleton[joint]!.at)[1];
    assert.ok(face(asleep) < face({}), id);
    assert.equal(asleep.eyes, "closed");
    assert.ok(posed(figure, jump).low >= standing.low + 3, `${id} jumps`);
    assert.equal(jump.eyes, "happy");
    assert.ok(["closed", "happy"].every((lid) => figure.parts.some((part) => part.only === lid)), `${id} can close its eyes`);
  }
});

test("the small pictures show the eyes from the front and the side, never from behind", () => {
  const white = (id: string, facing: Facing) => { const sprite = petSprite(petSpriteParts(petLook(id)), {}, facing), at: number[] = []; sprite.pixels.forEach((pixel, i) => { if (whitish(pixel)) at.push((i % sprite.width) - sprite.footX); }); return at; };
  // Pets without anything else that is white.
  for (const id of ["animal-pig", "animal-elephant", "gobkit-pet-dino-triceratops", "quaternius-monster-green-demon", "gobkit-pet-minion-c02"]) {
    const south = white(id, 0);
    assert.ok(Math.min(...south) < 0 && Math.max(...south) >= 0, `${id}: one eye on each side`);
    assert.ok(white(id, 1).length > 0 && white(id, 1).every((x) => x > 0), `${id} looks east`);
    assert.ok(white(id, 3).length > 0 && white(id, 3).every((x) => x < 0), `${id} looks west`);
    assert.equal(white(id, 2).length, 0, `${id} from behind`);
  }
});

test("steps follow the way walked, everything else the clock", () => {
  assert.equal(petClipAt({ clip: "walk", stride: 0.4 }, 0), petClipAt({ clip: "walk", stride: 0.4 }, 7.3, 0.2));
  assert.notEqual(petClipAt({ clip: "stand", stride: 0 }, 0), petClipAt({ clip: "stand", stride: 0 }, 1));
  for (const clip of PET_CLIP_IDS) assert.equal(new Set(Array.from({ length: 100 }, (_, i) => petFrame(clip, i / 100))).size, PET_CLIPS[clip].frames, clip);
});

test("every pet is built fast enough to appear without a pause", () => {
  const TRIES = 9;
  for (const id of KENNEY_PET_IDS) {
    // The middle of some tries: a busy computer must not decide this.
    const times = Array.from({ length: TRIES }, () => { const start = performance.now(); buildPet(petLook(id), "round"); return performance.now() - start; }).sort((a, b) => a - b);
    const usual = times[Math.floor(TRIES / 2)]!;
    assert.ok(usual < BUILD_MS, `${id} took ${usual.toFixed(1)} ms`);
  }
});
