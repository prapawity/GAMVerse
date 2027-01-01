import * as THREE from "three";
import { ART_EFFECT, ART_VOXELS_PER_M, gridFromBoxes, PERSON_SKELETON, personParts, type FigurePart, type ModelBox, type PersonLook, type Skeleton, type Vec3 } from "@gammyverse/shared";
import { buildFigureRig } from "./figureRig";

import type { EffectBone } from "../heroAvatars";
/** Props and light effects that are seen only during a signature move. */
type Effect = { pivot: Vec3; boxes: readonly ModelBox[]; solid?: boolean };
export type PersonEffects = Partial<Record<EffectBone, Effect>>;


/** The 3D figure of a person, in real size. personAnimator.ts moves it. */
export function buildPersonRig(look: PersonLook, effects: PersonEffects = {}): THREE.Group {
  // The thing in the hand hangs on the trunk: it stays upright while the arm turns, unless the pose turns it.
  const skeleton: Skeleton<string> = { ...PERSON_SKELETON, held: { at: [0, 0, 0], on: "body" } }, parts: FigurePart[] = personParts(look, "round"), n = ART_VOXELS_PER_M;
  for (const [bone, { pivot: [x, y, z], boxes, solid }] of Object.entries(effects) as [EffectBone, Effect][]) {
    const at: Vec3 = [x * n, y * n, z * n], grid = gridFromBoxes(boxes.map(([bx, by, bz, w, h, d, colour]) => [bx, by, bz, w, h, d, colour, solid ? ART_EFFECT.none : ART_EFFECT.glow] as const));
    skeleton[bone] = { at, on: null };
    parts.push({ joint: bone, grid, corner: [-grid.nx / 2, 0, -grid.nz / 2] });
  }
  const scene = buildFigureRig(skeleton, parts, "voxel-avatar", Object.keys(effects));
  scene.userData.trueSize = true;
  return scene;
}
