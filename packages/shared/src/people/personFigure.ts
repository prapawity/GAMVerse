import type { ArtGrid } from "../voxelArt/index.js";
import type { FigurePart, Skeleton } from "../figures/figure.js";
import { assembled, figureSprite, placeJoints, type Facing, type FigureSprite } from "../figures/figure.js";
import { combine, moved, movedTo, placementOf, STILL, turnOnly, type JointPose, type Placement, type Vec3 } from "../figures/placement.js";
import { armGrids, JOINTS, legGrids, trunkGrid, TRUNK } from "./personBody.js";
import { happyGrid, headCorner, headGrid, lidsGrid, mouthGrid, type HeadShape } from "./personHead.js";
import type { PersonLook } from "./personLook.js";
import type { PersonJoint, PersonPose } from "./personPose.js";

export type PersonPart = FigurePart<PersonJoint | "held"> & { only?: "closed" | "happy" | "mouth" };

/** Heads differ: "round" for the 3D figure; for sprites one that shows mostly the face, seen from the front or the side. */
export type HeadView = "round" | "front" | "side";
const HEADS: Record<HeadView, HeadShape & { forward: number }> = {
  round: { width: 22, depth: 18, sideEyes: false, forward: 1 }, front: { width: 22, depth: 11, sideEyes: false, forward: 1.5 }, side: { width: 14, depth: 18, sideEyes: true, forward: 2 },
};

const mirrored = ([x, y, z]: Vec3): Vec3 => [-x, y, z];
export const PERSON_SKELETON: Skeleton<PersonJoint> = {
  body: { at: [0, 0, 0], on: null }, head: { at: JOINTS.neck, on: "body" },
  armL: { at: mirrored(JOINTS.shoulder), on: "body" }, armR: { at: JOINTS.shoulder, on: "body" }, foreL: { at: mirrored(JOINTS.elbow), on: "armL" }, foreR: { at: JOINTS.elbow, on: "armR" },
  legL: { at: mirrored(JOINTS.hip), on: "body" }, legR: { at: JOINTS.hip, on: "body" }, shinL: { at: mirrored(JOINTS.knee), on: "legL" }, shinR: { at: JOINTS.knee, on: "legR" },
};
/** Where the right hand holds a thing. A thing's own point (0, 0, 0) goes there. */
export const PALM: Vec3 = JOINTS.palm;

export function personParts(look: PersonLook, view: HeadView): PersonPart[] {
  const shape = HEADS[view], at = headCorner(shape), corner: Vec3 = [at.x, at.y + JOINTS.neck[1], at.z + shape.forward];
  const parts: PersonPart[] = [{ joint: "body", grid: trunkGrid(look), corner: [-TRUNK.x, 0, -TRUNK.z] }];
  for (const [side, name] of [[-1, "L"], [1, "R"]] as const) {
    const { upper, fore } = armGrids(look, side), { thigh, shin } = legGrids(look, side);
    parts.push({ joint: `leg${name}`, ...thigh }, { joint: `shin${name}`, ...shin }, { joint: `arm${name}`, ...upper }, { joint: `fore${name}`, ...fore });
  }
  parts.push({ joint: "head", grid: headGrid(look, shape), corner }, { joint: "head", only: "closed", grid: lidsGrid(look, shape), corner }, { joint: "head", only: "happy", grid: happyGrid(look, shape), corner });
  const mouth = mouthGrid(shape);
  if (mouth) parts.push({ joint: "head", only: "mouth", grid: mouth, corner });
  return parts;
}

export const personShows = (part: PersonPart, pose: PersonPose) => !part.only || (part.only === "mouth" ? pose.mouth === true : pose.eyes === part.only);

/** Joints of a person, and the thing in the hand. `flat` is for sprites: a turned head would smear the few pixels of a face. */
export function placePerson(pose: PersonPose, flat = false): Record<PersonJoint | "held", Placement> {
  const places = placeJoints(PERSON_SKELETON, (joint) => pose[joint]);
  if (flat && places.body[4] > LYING) places.head = steppedHead(places.body, pose.head);
  const upright = combine(turnOnly(places.body), placementOf({ turn: pose.held ?? [0, 0, 0] }, [0, 0, 0]));
  return { ...places, held: movedTo(upright, moved(places.foreR, PALM)) };
}
/** Below this upright share of the trunk the person lies down, and the head turns with the trunk. */
const LYING = 0.6;
const NOD_DOWN = 4, NOD_AHEAD = 6, TILT_ASIDE = 8;
/** A nod becomes one step down and ahead, a tilt one step to the side. */
function steppedHead(trunk: Placement, head: JointPose | undefined): Placement {
  const neck = JOINTS.neck, [x = 0, , z = 0] = head?.turn ?? [], [dx, dy, dz] = head?.shift ?? [0, 0, 0], [nx, ny, nz] = moved(trunk, neck);
  return movedTo(STILL, [Math.round(nx - neck[0] + dx - z * TILT_ASIDE), Math.round(ny - neck[1] + dy - Math.abs(x) * NOD_DOWN), Math.round(nz - neck[2] + dz + x * NOD_AHEAD)]);
}

/** Somebody standing still, as one model: for picker cards. */
export function standingPerson(look: PersonLook): ArtGrid {
  const pose: PersonPose = {};
  return assembled(personParts(look, "front").filter((part) => personShows(part, pose)), placePerson(pose, true)).grid;
}

export type PersonSpriteParts = { front: PersonPart[]; side: PersonPart[] };
export const personSpriteParts = (look: PersonLook): PersonSpriteParts => ({ front: personParts(look, "front"), side: personParts(look, "side") });

/** Somebody who lies on their back shows the whole face from every side. */
export function personSprite(parts: PersonSpriteParts, pose: PersonPose, facing: Facing, held?: PersonPart): FigureSprite {
  const places = placePerson(pose, true), own = (facing % 2 && places.body[4] > LYING ? parts.side : parts.front).filter((part) => personShows(part, pose));
  return figureSprite(assembled(held ? [...own, held] : own, places), facing);
}
