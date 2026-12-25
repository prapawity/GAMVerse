import type { ArtGrid } from "../voxelArt/index.js";
import type { FigurePart, Skeleton } from "../figures/figure.js";
import { assembled, figureSprite, placeJoints, ROWS_REPEAT, trimmed, type Facing, type FigureSprite } from "../figures/figure.js";
import { combine, moved, movedTo, placementOf, STILL, turnOnly, type JointPose, type Placement, type Vec3 } from "../figures/placement.js";
import { clothPose, isCloth, type PersonBone } from "./body/cloth.js";
import { sideStance } from "./body/stance.js";
import { laterPart } from "./laterPart.js";
import { bodyParts, JOINTS } from "./personBody.js";
import { happyGrid, headCorner, headGrid, lidsGrid, mouthGrid, type HeadShape } from "./personHead.js";
import type { PersonLook } from "./personLook.js";
import { mirroredPose, type PersonJoint, type PersonPose } from "./personPose.js";
import { fingerParts } from "./poses/finger.js";
import { frownGrid, sadGrid, wideGrid } from "./poses/feelingFaces.js";
import { heldInView, swapsHands, tippedInView, type HeldPart } from "./things/heldPart.js";

/** Parts that show only in some poses. */
export const PERSON_EXTRAS = ["closed", "happy", "sad", "wide", "frown", "mouth", "fingerL", "fingerR"] as const;
export type PersonExtra = (typeof PERSON_EXTRAS)[number];
export type PersonPart = FigurePart<PersonBone | "held"> & { only?: PersonExtra };

/** Heads differ: "round" for the 3D figure; for sprites one that shows mostly the face, seen from the front or the side. */
export type HeadView = "round" | "front" | "side";
const HEADS: Record<HeadView, HeadShape & { forward: number }> = {
  round: { width: 22, depth: 18, sideEyes: false, forward: 1 }, front: { width: 22, depth: 11, sideEyes: false, forward: 1.5 }, side: { width: 10, depth: 22, sideEyes: true, forward: 1 },
};

const mirrored = ([x, y, z]: Vec3): Vec3 => [-x, y, z];
export const PERSON_SKELETON: Skeleton<PersonBone> = {
  body: { at: [0, 0, 0], on: null }, head: { at: JOINTS.neck, on: "body" },
  armL: { at: mirrored(JOINTS.shoulder), on: "body" }, armR: { at: JOINTS.shoulder, on: "body" }, foreL: { at: mirrored(JOINTS.elbow), on: "armL" }, foreR: { at: JOINTS.elbow, on: "armR" },
  legL: { at: mirrored(JOINTS.hip), on: "body" }, legR: { at: JOINTS.hip, on: "body" }, shinL: { at: mirrored(JOINTS.knee), on: "legL" }, shinR: { at: JOINTS.knee, on: "legR" },
  hem: { at: JOINTS.cloak, on: "body" }, cloak: { at: JOINTS.cloak, on: "body" },
};
/** Where a hand holds a thing. A thing's own point (0, 0, 0) goes there. */
export const PALM: Vec3 = JOINTS.palm;

/** What lies over the usual face in some poses. The corners of the mouth are not seen from the side. */
const FACES: readonly (readonly [PersonExtra, (look: PersonLook, shape: HeadShape) => ArtGrid])[] = [
  ["closed", lidsGrid], ["happy", happyGrid], ["sad", sadGrid], ["wide", wideGrid], ["mouth", (_look, shape) => mouthGrid(shape)!], ["frown", frownGrid],
];

export function personParts(look: PersonLook, view: HeadView): PersonPart[] {
  const shape = HEADS[view], at = headCorner(shape), corner: Vec3 = [at.x, at.y + JOINTS.neck[1], at.z + shape.forward];
  const parts: PersonPart[] = bodyParts(look, shape.sideEyes);
  parts.push({ joint: "head", grid: headGrid(look, shape), corner });
  for (const [only, build] of FACES) if (!shape.sideEyes || (only !== "frown" && only !== "mouth")) parts.push(laterPart({ joint: "head", only, corner }, () => build(look, shape)));
  parts.push(...fingerParts(look));
  return parts;
}

export const showsExtra = (extra: PersonExtra, pose: PersonPose): boolean =>
  extra === "mouth" ? pose.mouth === true : extra === "frown" ? pose.eyes === "sad" && !pose.mouth : extra === "fingerL" ? pose.finger === "L" : extra === "fingerR" ? pose.finger === "R" : pose.eyes === extra;
export const personShows = (part: PersonPart, pose: PersonPose) => !part.only || showsExtra(part.only, pose);

/**
 * Joints of a person, and the thing in the hand. `flat` is for sprites: a turned head would smear the few pixels of a face.
 * `farSide` is the side away from the viewer in a picture from the side, -1 or 1. The head is narrower there, so hands
 * beside it come closer, and one held up behind it is moved until it shows above.
 */
export function placePerson(pose: PersonPose, flat = false, facing: Facing = 0): Record<PersonBone | "held", Placement> {
  const farSide = facing === 1 ? 1 : facing === 3 ? -1 : 0;
  const places = placeJoints(PERSON_SKELETON, (joint) => (isCloth(joint) ? clothPose(joint, pose) : pose[joint]));
  if (flat && places.body[4] > LYING) places.head = steppedHead(places.body, pose.head, facing);
  if (farSide && places.body[4] > LYING) sideStance(places, pose, farSide);
  if (farSide) for (const [side, hand] of [[-1, "L"], [1, "R"]] as const) {
    const high = moved(places[`fore${hand}`], side < 0 ? mirrored(PALM) : PALM)[1];
    if (high > BESIDE_HEAD) for (const joint of [`arm${hand}`, `fore${hand}`] as const) places[joint] = combine([1, 0, 0, 0, 1, 0, 0, 0, 1, -side * NARROWER, side === farSide && high > HELD_UP ? ABOVE_HEAD : 0, 0], places[joint]);
  }
  const turned = placementOf({ turn: pose.held ?? [0, 0, 0] }, [0, 0, 0]), palm = pose.hand === "L" ? moved(places.foreL, mirrored(PALM)) : moved(places.foreR, PALM);
  // A sprite has too few pixels to show a thing that leans with every step: it stays upright and moves by whole cubes.
  return { ...places, held: flat ? movedTo(turned, [Math.round(palm[0]), Math.round(palm[1]), Math.round(palm[2])]) : movedTo(combine(turnOnly(places.body), turned), palm) };
}
/** Below this upright share of the trunk the person lies down, and the head turns with the trunk. */
const LYING = 0.6;
/** A palm this high lies beside the head, which is so many cubes narrower on each side than from the front. */
const BESIDE_HEAD = 21, HELD_UP = 26, ABOVE_HEAD = 9, NARROWER = (HEADS.front.width - HEADS.side.width) / 2;
const NOD_DOWN = 4, NOD_AHEAD = 6, TILT_ASIDE = 8;
/** Heads lean ahead of the neck. Seen from behind that would lift them in the picture, and people would grow when they turn. */
const LEAN_FROM_BEHIND = 2;
/** A nod becomes one step down and ahead, a tilt one step to the side. */
function steppedHead(trunk: Placement, head: JointPose | undefined, facing: Facing): Placement {
  const neck = JOINTS.neck, [x = 0, , z = 0] = head?.turn ?? [], [dx, dy, dz] = head?.shift ?? [0, 0, 0], [nx, ny, nz] = moved(trunk, neck);
  return movedTo(STILL, [Math.round(nx - neck[0] + dx - z * TILT_ASIDE), Math.round(ny - neck[1] + dy - Math.abs(x) * NOD_DOWN), Math.round(nz - neck[2] + dz + x * NOD_AHEAD - (facing === 2 ? LEAN_FROM_BEHIND : 0))]);
}

/** Somebody standing still, as one model: for picker cards. */
export function standingPerson(look: PersonLook): ArtGrid {
  const pose: PersonPose = {};
  return assembled(personParts(look, "front").filter((part) => personShows(part, pose)), placePerson(pose, true)).grid;
}

export type PersonSpriteParts = { readonly front: PersonPart[]; readonly side: PersonPart[] };
/** Each side is built when a picture first needs it, and kept without the empty space around its parts. */
export function personSpriteParts(look: PersonLook): PersonSpriteParts {
  let front: PersonPart[] | undefined, side: PersonPart[] | undefined;
  const kept = (view: HeadView) => personParts(look, view).map((part) => (part.only ? part : trimmed(part)));
  return { get front() { return (front ??= kept("front")); }, get side() { return (side ??= kept("side")); } };
}

/** Somebody who lies on their back shows the whole face from every side. Seen from the east the right hand would be behind the body, so there the figure does everything with the left one. */
export function personSprite(parts: PersonSpriteParts, pose: PersonPose, facing: Facing, held?: HeldPart): FigureSprite {
  const tipped = held ? { ...pose, held: tippedInView(held, facing, pose.held) } : pose, seen = swapsHands(facing, held?.farHand || pose.farHand) ? mirroredPose(tipped) : tipped;
  const places = placePerson(seen, true, facing), own: PersonPart[] = (facing % 2 && places.body[4] > LYING ? parts.side : parts.front).filter((part) => personShows(part, seen));
  return figureSprite(assembled(held ? [...own, heldInView(held, facing)] : own, places, ROWS_REPEAT), facing);
}
