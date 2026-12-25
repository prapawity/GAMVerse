import { ArtGrid, cellColour, PERSON_FRONT_LIGHT } from "../voxelArt/artGrid.js";
import type { FigurePart, Skeleton } from "../figures/figure.js";
import { assembled, figureSprite, placeJoints, ROWS_REPEAT, trimmed, type Facing, type FigureSprite } from "../figures/figure.js";
import { combine, moved, movedTo, placementOf, STILL, turnOnly, type JointPose, type Placement, type Vec3 } from "../figures/placement.js";
import { clothPose, isCloth, type PersonBone } from "./body/cloth.js";
import { sideStance } from "./body/stance.js";
import { laterPart } from "./laterPart.js";
import { bodyParts, JOINTS } from "./personBody.js";
import { happyGrid, headCorner, headGrid, lidsGrid, mouthGrid, type HeadShape } from "./personHead.js";
import type { PersonLook } from "./personLook.js";
import { movedOnRows, onFixedRows, poseInPicture, drawnArm } from "./personPicture.js";
import { mirroredPose, type Hand, type PersonPose } from "./personPose.js";
import { handParts, pressedHands } from "./poses/hands.js";
import { handsInPicture } from "./poses/pictureHands.js";
import { frownGrid, sadGrid, sideMouth, upGrid, wideGrid, yawnGrid } from "./poses/feelingFaces.js";
import { heldInView, tippedInView, type HeldPart } from "./things/heldPart.js";

/** Parts that show only in some poses. */
export const PERSON_EXTRAS = ["closed", "happy", "sad", "wide", "up", "frown", "mouth", "yawn", "fingerL", "fingerR", "palmL", "palmR", "thumbL", "thumbR", "pressed"] as const;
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

/** What lies over the usual face in some poses. Seen from the side nobody pulls down the corners of the mouth. */
const FACES: readonly (readonly [PersonExtra, (look: PersonLook, shape: HeadShape) => ArtGrid])[] = [
  ["closed", lidsGrid], ["happy", happyGrid], ["sad", sadGrid], ["wide", wideGrid], ["up", upGrid],
  ["mouth", (_look, shape) => mouthGrid(shape) ?? sideMouth(shape)], ["yawn", (_look, shape) => yawnGrid(shape)], ["frown", frownGrid],
];

export function personParts(look: PersonLook, view: HeadView): PersonPart[] {
  const shape = HEADS[view], at = headCorner(shape), corner: Vec3 = [at.x, at.y + JOINTS.neck[1], at.z + shape.forward];
  const parts: PersonPart[] = bodyParts(look, shape.sideEyes);
  parts.push({ joint: "head", grid: headGrid(look, shape), corner });
  for (const [only, build] of FACES) if (only !== "frown" || !shape.sideEyes) parts.push(laterPart({ joint: "head", only, corner }, () => build(look, shape)));
  if (view === "round") parts.push(...handParts(look), pressedHands(look));
  return parts;
}

export function showsExtra(extra: PersonExtra, pose: PersonPose): boolean {
  if (extra === "mouth") return pose.mouth === true;
  if (extra === "yawn" || extra === "frown") return pose.mouth === extra;
  if (extra === "pressed") return pose.pressed === true;
  return pose.eyes === extra || pose.shapes?.[extra.at(-1) as Hand] === extra.slice(0, -1);
}
export const personShows = (part: PersonPart, pose: PersonPose) => !part.only || showsExtra(part.only, pose);

/** Joints of a person, and the thing in the hand. `flat` is for the picture of one side: a turned head would smear the few pixels of a face. */
export function placePerson(pose: PersonPose, flat = false, facing: Facing = 0): Record<PersonBone | "held", Placement> {
  const places = placeJoints(PERSON_SKELETON, (joint) => (isCloth(joint) ? clothPose(joint, pose) : pose[joint]));
  if (flat && places.body[4] > LYING) {
    places.head = steppedHead(places.body, pose.head, facing);
    if (facing % 2) sideStance(places, pose, facing === 1 ? 1 : -1);
  }
  const turned = placementOf({ turn: pose.held ?? [0, 0, 0] }, [0, 0, 0]), palm = pose.hand === "L" ? moved(places.foreL, mirrored(PALM)) : moved(places.foreR, PALM);
  // A sprite has too few pixels to show a thing that leans with every step: it stays upright and moves by whole cubes.
  return { ...places, held: flat ? movedTo(turned, [Math.round(palm[0]), Math.round(palm[1]), Math.round(palm[2])]) : movedTo(combine(turnOnly(places.body), turned), palm) };
}
/** Below this upright share of the trunk the person lies down, and the head turns with the trunk. */
const LYING = 0.6;
const NOD_DOWN = 4, NOD_AHEAD = 6, TILT_ASIDE = 8;
/** Heads lean ahead of the neck. Seen from behind that would lift them in the picture, and people would grow when they turn. */
const LEAN_FROM_BEHIND = 2;
/** A nod becomes one step down and ahead, a tilt one step to the side. */
function steppedHead(trunk: Placement, head: JointPose | undefined, facing: Facing): Placement {
  const neck = JOINTS.neck, [x = 0, , z = 0] = head?.turn ?? [], [dx, dy, dz] = head?.shift ?? [0, 0, 0], [nx, ny, nz] = moved(trunk, neck);
  // Seen from the side, a step to the side would only look like one up or down.
  return movedTo(STILL, onFixedRows([nx - neck[0] + (facing % 2 ? 0 : dx - z * TILT_ASIDE), ny - neck[1] + dy - Math.abs(x) * NOD_DOWN, nz - neck[2] + dz + x * NOD_AHEAD - (facing === 2 ? LEAN_FROM_BEHIND : 0)], facing));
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

/**
 * Somebody who lies on their back shows the whole face from every side. What the right hand does must be seen, so in a
 * picture from the east, where that hand is behind the body, the figure does everything with the left one.
 */
export function personSprite(parts: PersonSpriteParts, pose: PersonPose, facing: Facing, held?: HeldPart): FigureSprite {
  const own = poseInPicture(pose, facing), tipped = held ? { ...own, held: tippedInView(held, facing, own.held) } : own, seen = facing === 1 ? mirroredPose(tipped) : tipped, places = placePerson(seen, true, facing);
  const person = facing % 2 && places.body[4] > LYING ? parts.side : parts.front, skin = cellColour(person.find(({ joint }) => joint === "foreR")!.grid.at(1, 1, 1));
  const shown: FigurePart[] = person.filter((part) => personShows(part, seen)).map((part) => drawnArm(part, seen)), hands = handsInPicture(seen, places, skin, facing);
  if (held) {
    const { part, fingers } = heldInView(held, facing);
    if (!seen.held?.some(Boolean)) places.held = movedOnRows(places.held, facing, part.corner[1]);
    shown.push(part, ...fingers.map(({ corner, size: [w, h, d] }) => ({ joint: "held", grid: new ArtGrid(w, h, d, PERSON_FRONT_LIGHT).box(0, 0, 0, w, h, d, skin), corner })));
  }
  return figureSprite(assembled([...shown, ...hands.parts], { ...places, ...hands.at }, ROWS_REPEAT), facing);
}
