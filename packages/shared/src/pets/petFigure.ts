import { assembled, figureSprite, placeJoints, type Facing, type FigurePart, type FigureSprite } from "../figures/figure.js";
import { moved, movedTo, STILL, type JointPose, type Placement } from "../figures/placement.js";
import type { ArtGrid } from "../voxelArt/artGrid.js";
import type { PetView } from "./clay.js";
import type { PetLook } from "./petLook.js";
import { petPose, type PetClipId, type PetMeasures } from "./petClips.js";
import type { PetJoint, PetPose } from "./petPose.js";
import { bird } from "./plans/bird.js";
import { blob } from "./plans/blob.js";
import { crawler } from "./plans/crawler.js";
import { flyer } from "./plans/flyer.js";
import { fourLegs } from "./plans/fourLegs.js";
import type { PetShape } from "./plans/shape.js";
import { fish } from "./plans/fish.js";
import { dino, imp } from "./plans/upright.js";

const PLANS: Record<PetLook["plan"], (look: PetLook, view: PetView) => PetShape> = { fourLegs, bird, fish, flyer, crawler, dino, imp, blob };
export type PetFigure = PetShape & PetMeasures & { look: PetLook; view: PetView };

export function buildPet(look: PetLook, view: PetView): PetFigure {
  const shape = PLANS[look.plan](look, view);
  const lowest = (counts: (joint: PetJoint) => boolean) => Math.min(...shape.parts.flatMap((part) => (!part.only && counts(part.joint) ? part.corner[1] : [])), FAR_UP);
  return { look, view, ...shape, belly: Math.max(0, lowest((joint) => joint !== "head" && !joint.startsWith("leg"))), headLow: lowest((joint) => joint === "head") };
}
const FAR_UP = 99;

/** Lids and the open mouth are parts of their own, shown only in some poses. */
export const petShowsExtra = (extra: string, pose: PetPose): boolean => (extra === "mouth" ? pose.mouth === true : pose.eyes === extra);
export const petShows = (part: FigurePart<PetJoint>, pose: PetPose): boolean => !part.only || petShowsExtra(part.only, pose);

/** Below this turn a body in a small picture stays straight: single cubes that jump look like noise. */
const LEAST_TURN = 0.2;
/** Limbs that beat up and back; all others reach up and forward. And the highest beat in a picture. */
const WINGS: ReadonlySet<string> = new Set(["wing", "bat", "feather", "clear", "fin", "flipper"]), HIGHEST_BEAT = 1.3;
/**
 * The map is seen from above: what swings toward the viewer would be painted below the feet. So in a picture from the
 * side, wings and arms keep to the plane of the picture.
 */
function inPlane(pose: JointPose | undefined, side: -1 | 1, wing: boolean): JointPose | undefined {
  if (!pose?.turn) return pose;
  const [x, , z] = pose.turn, up = z * side;
  return { turn: [x + (wing ? Math.min(up, HIGHEST_BEAT) : -up), 0, 0], shift: pose.shift && [0, pose.shift[1], pose.shift[2]] };
}
/** Joints of a pet in a pose. In a picture the head stays upright: turned, it would smear the few pixels of its face. */
export function placePet({ skeleton, view, look }: PetFigure, pose: PetPose): Record<string, Placement> {
  const flat = view !== "round", wing = WINGS.has(look.arms?.kind ?? "");
  const places = placeJoints(skeleton, (joint): JointPose | undefined => {
    const own = pose[joint as PetJoint];
    if (view === "side" && (joint === "armL" || joint === "armR")) return inPlane(own, joint === "armL" ? -1 : 1, wing);
    return flat && joint === "body" && own?.turn && Math.max(...own.turn.map(Math.abs)) < LEAST_TURN ? { shift: own.shift } : own;
  });
  if (flat && skeleton.head && places.head) {
    const neck = skeleton.head.at, [x, y, z] = moved(places.body!, neck), [dx, dy, dz] = pose.head?.shift ?? [0, 0, 0];
    places.head = movedTo(STILL, [Math.round(x - neck[0] + dx), Math.round(y - neck[1] + dy), Math.round(z - neck[2] + dz)]);
  }
  return places;
}

export type PetSpriteParts = Record<Exclude<PetView, "round">, PetFigure>;
export const petSpriteParts = (look: PetLook): PetSpriteParts => ({ front: buildPet(look, "front"), back: buildPet(look, "back"), side: buildPet(look, "side") });
/** The figure that is painted for a direction. */
export const petSeen = (parts: PetSpriteParts, facing: Facing): PetFigure => (facing % 2 ? parts.side : facing ? parts.back : parts.front);

const posed = (figure: PetFigure, pose: PetPose) => assembled<string>(figure.parts.filter((part) => petShows(part, pose)), placePet(figure, pose));
export const petSprite = (parts: PetSpriteParts, pose: PetPose, facing: Facing): FigureSprite => figureSprite(posed(petSeen(parts, facing), pose), facing);

/** A pet standing still, as one model: for picker cards. */
export const standingPet = (look: PetLook): ArtGrid => posed(buildPet(look, "front"), {}).grid;
export const petPoseOf = (figure: PetFigure, clip: PetClipId, at: number): PetPose => petPose(figure.look.plan, clip, at, figure);
