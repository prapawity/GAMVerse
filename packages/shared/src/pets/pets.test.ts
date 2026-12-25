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
import { PET_JOINTS, type PetJoint, type PetPose } from "./petPose.js";

/** A pet beside a person of 1.4 m: big enough to see its face, small enough to fit beside its owner. */
const HEIGHT_M = { least: 0.4, most: 0.85 } as const, WIDEST_M = 1.1;
/** A paw may dip this far below the floor while it swings, and stand this far above it. */
const FLOOR_SLACK = 2;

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
  for (const id of ["animal-pig", "animal-elephant", "gobkit-pet-dino-triceratops", "quaternius-monster-cthulhu", "gobkit-pet-minion-c02"]) {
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

/** Work that building a pet takes. A count never varies, however busy the computer is; the time itself is measured by hand (under 3 ms). */
const MOST_PARTS = 12, MOST_CUBES = 4500;
test("no pet is so rich in detail that it could not appear without a pause", () => {
  for (const [id, { parts }] of PETS) {
    const cubes = parts.reduce((sum, { grid }) => sum + grid.cells.reduce((n, cell) => n + (cell ? 1 : 0), 0), 0);
    assert.ok(parts.length <= MOST_PARTS && cubes <= MOST_CUBES, `${id}: ${parts.length} parts, ${cubes} cubes`);
  }
});

const channels = (colour: number) => [16, 8, 0].map((shift) => (colour >> shift) & 255) as [number, number, number];
const light = ([r, g, b]: [number, number, number]) => 0.3 * r + 0.59 * g + 0.11 * b;
/** Another colour, not only the coat in more or less light. */
function differs(pixel: number, coat: number): boolean {
  const seen = channels(pixel), base = channels(coat), share = light(seen) / light(base);
  return share < 0.74 || share > 1.35 || Math.hypot(...seen.map((v, k) => v - base[k]! * share)) > 40;
}
test("from behind, every pet shows a second colour, not only its coat", () => {
  const SECOND_COLOUR = 0.05;
  for (const id of KENNEY_PET_IDS) {
    const look = petLook(id), { width, pixels } = petSprite(petSpriteParts(look), {}, 2);
    // The dark outline does not count.
    const inside = [...pixels].filter((pixel, i) => pixel && [1, -1, width, -width].every((step) => pixels[i + step]));
    const second = inside.filter((pixel) => differs(pixel, look.coat.main)).length / inside.length;
    assert.ok(second >= SECOND_COLOUR, `${id}: ${(second * 100).toFixed(0)} %`);
  }
});

/** The lowest painted row under the point where the pet stands. */
function lowestRow({ width, pixels, footY }: ReturnType<typeof petSprite>): number {
  let last = pixels.length - 1;
  while (last > 0 && !pixels[last]) last -= 1;
  return Math.floor(last / width) - footY;
}
test("nothing of a bird hangs below its feet while it stands, walks, runs or is happy", () => {
  for (const id of KENNEY_PET_IDS.filter((pet) => petLook(pet).plan === "bird")) {
    const parts = petSpriteParts(petLook(id)), feet = { ...parts, side: { ...parts.side, parts: parts.side.parts.filter(({ joint }) => joint.startsWith("leg")) } };
    for (const clip of ["stand", "walk", "run", "happy"] as const) for (let frame = 0; frame < PET_CLIPS[clip].frames; frame += 1) for (const facing of [1, 3] as const) {
      const pose = petPoseOf(parts.side, clip, frame / PET_CLIPS[clip].frames);
      assert.ok(lowestRow(petSprite(parts, pose, facing)) <= lowestRow(petSprite(feet, pose, facing)), `${id}: ${clip}, picture ${frame}, facing ${facing}`);
    }
  }
});

test("little monsters stand on two flat feet when seen from the side, and are as thick as from the front", () => {
  const STEP = 3, FOOT_LONG = 5, THICK = 0.85;
  for (const id of KENNEY_PET_IDS.filter((pet) => petLook(pet).plan === "imp")) {
    const look = petLook(id), { side } = petSpriteParts(look), long = (part: PetJoint) => side.parts.find(({ joint, only }) => joint === part && !only)!.grid.nz;
    const feet = side.parts.filter(({ joint }) => joint.startsWith("leg")).map(({ grid, corner }) => {
      const sole = Array.from({ length: grid.nz }, (_, z) => z).filter((z) => grid.at(grid.nx >> 1, 0, z));
      return { long: sole.length, middle: corner[2] + (sole[0]! + sole.at(-1)! + 1) / 2, floor: corner[1] };
    });
    assert.equal(feet.length, 2, id);
    assert.ok(feet.every(({ long, floor }) => long >= FOOT_LONG && floor === 0), `${id} has long flat feet`);
    assert.ok(Math.abs(feet[0]!.middle - feet[1]!.middle) >= STEP, `${id} has its feet apart`);
    assert.ok(long("body") >= look.body![0] * THICK && long("head") >= look.head.size[0] * THICK, `${id} is not flat`);
  }
});

test("heads are domes: narrower at the top than at the cheeks, which are the widest place", () => {
  const CORNER = 3;
  for (const id of ["animal-pig", "gobkit-pet-farm-piglet", "gobkit-pet-animal-hippo", "animal-tiger", "animal-cat", "gobkit-pet-animal-corgi", "animal-chick"]) {
    const look = petLook(id), { grid } = buildPet({ ...look, head: { size: look.head.size, eyes: look.head.eyes, cheeks: false } }, "front").parts.find(({ joint, only }) => joint === "head" && !only)!;
    const rows = Array.from({ length: grid.ny }, (_, y) => { let wide = 0; for (let x = 0; x < grid.nx; x += 1) for (let z = 0; z < grid.nz; z += 1) if (grid.at(x, y, z)) { wide += 1; break; } return wide; }), widest = Math.max(...rows);
    assert.ok(widest - rows.at(-1)! >= CORNER * 2, `${id}: ${rows.at(-1)} of ${widest} at the top`);
    assert.ok(rows[0]! < widest, `${id} has a chin`);
    assert.ok(rows.indexOf(widest) < grid.ny / 2, `${id} has its cheeks low`);
  }
});

test("eyes lie level in the pictures: a step into the depth would slant them like angry ones", () => {
  for (const id of KENNEY_PET_IDS) {
    const { front, side } = petSpriteParts(petLook(id)), depth = (figure: PetFigure, axis: 0 | 2) => {
      const { grid } = figure.parts.find(({ only }) => only === "closed")!, planes = new Set<number>();
      for (let y = 0; y < grid.ny; y += 1) for (let z = 0; z < grid.nz; z += 1) for (let x = 0; x < grid.nx; x += 1) if (grid.at(x, y, z)) planes.add(axis ? z : x);
      return planes.size;
    };
    assert.equal(depth(front, 2), 1, `${id} from the front`);
    assert.ok(depth(side, 0) <= 2, `${id} from the side: one plane for each eye`);
  }
});
