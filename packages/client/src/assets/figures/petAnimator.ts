import type * as THREE from "three";
import { PET_JOINTS, petClipAt, petPose, petShowsExtra, type PetActivity, type PetMeasures, type PetPlan } from "@gammyverse/shared";
import { FigureJoints } from "./figureJoints";

const EXTRAS = ["closed", "happy", "mouth"] as const;

/** Moves one copy of a pet's model (petRig.ts) by the shared poses. */
export class PetAnimator {
  private readonly joints: FigureJoints<(typeof EXTRAS)[number]>;
  private readonly plan: PetPlan;
  private readonly measures: PetMeasures;
  /** Different per pet, so that they do not breathe in step. */
  private readonly shift = Math.random();
  private seconds = 0;

  constructor(model: THREE.Object3D) {
    const { plan, ...measures } = model.userData.petMoves as PetMeasures & { plan: PetPlan };
    this.plan = plan;
    this.measures = measures;
    this.joints = new FigureJoints(model, PET_JOINTS, EXTRAS);
  }

  /** @param lively false holds a resting pet still: "reduce motion", or idle movement switched off. Steps follow its way in any case. */
  update(activity: PetActivity, deltaS: number, lively = true): void {
    if (lively) this.seconds += deltaS;
    const blend = this.joints.flow(activity.clip, deltaS), pose = petPose(this.plan, activity.clip, petClipAt(activity, lively ? this.seconds : 0, lively ? this.shift : 0), this.measures);
    for (const name of PET_JOINTS) this.joints.pose(name, pose[name], blend);
    this.joints.showExtras((extra) => petShowsExtra(extra, pose));
  }
}
