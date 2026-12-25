import * as THREE from "three";
import { ART_VOXELS_PER_M, PET_JOINTS, petClipAt, petPose, petShowsExtra, type PetActivity, type PetMeasures, type PetPlan } from "@gammyverse/shared";
import { HIDDEN_SCALE, SHOWN_SCALE } from "./figureRig";

const METRE = 1 / ART_VOXELS_PER_M;
/** Time in which one clip flows into the next. */
const FADE_S = 0.18;
const EXTRAS = ["closed", "happy", "mouth"] as const, NONE = [0, 0, 0] as const;

type MovingBone = { bone: THREE.Object3D; rest: THREE.Vector3; fromTurn: THREE.Quaternion; fromPlace: THREE.Vector3 };
const euler = new THREE.Euler(), turn = new THREE.Quaternion(), place = new THREE.Vector3();

/** Moves one copy of a pet's model (petRig.ts) by the shared poses. */
export class PetAnimator {
  private readonly joints: readonly (readonly [(typeof PET_JOINTS)[number], MovingBone])[];
  private readonly extras: readonly (readonly [string, THREE.Object3D])[];
  private readonly moves: PetMeasures & { plan: PetPlan };
  /** Different per pet, so that they do not breathe in step. */
  private readonly shift = Math.random();
  private seconds = 0;
  private shown: PetActivity["clip"] | null = null;
  private faded = 1;

  constructor(model: THREE.Object3D) {
    this.moves = model.userData.petMoves;
    this.joints = PET_JOINTS.flatMap((name) => {
      const bone = model.getObjectByName(name);
      return bone ? [[name, { bone, rest: bone.position.clone(), fromTurn: bone.quaternion.clone(), fromPlace: bone.position.clone() }] as const] : [];
    });
    this.extras = EXTRAS.flatMap((name) => { const bone = model.getObjectByName(name); return bone ? [[name, bone] as const] : []; });
  }

  /** @param lively false holds a resting pet still: "reduce motion", or idle movement switched off. Steps follow its way in any case. */
  update(activity: PetActivity, deltaS: number, lively = true): void {
    if (lively) this.seconds += deltaS;
    if (activity.clip !== this.shown) {
      for (const [, { bone, fromTurn, fromPlace }] of this.joints) { fromTurn.copy(bone.quaternion); fromPlace.copy(bone.position); }
      this.faded = this.shown ? 0 : 1;
      this.shown = activity.clip;
    }
    this.faded = Math.min(1, this.faded + deltaS / FADE_S);
    const { plan, ...measures } = this.moves, blend = this.faded * this.faded * (3 - 2 * this.faded);
    const pose = petPose(plan, activity.clip, petClipAt(activity, lively ? this.seconds : 0, lively ? this.shift : 0), measures);
    for (const [name, joint] of this.joints) {
      const [ax, ay, az] = pose[name]?.turn ?? NONE, [x, y, z] = pose[name]?.shift ?? NONE;
      turn.setFromEuler(euler.set(ax, ay, az, "YXZ"));
      place.set(joint.rest.x + x * METRE, joint.rest.y + y * METRE, joint.rest.z + z * METRE);
      joint.bone.quaternion.slerpQuaternions(joint.fromTurn, turn, blend);
      joint.bone.position.lerpVectors(joint.fromPlace, place, blend);
    }
    for (const [name, bone] of this.extras) bone.scale.setScalar(petShowsExtra(name, pose) ? SHOWN_SCALE : HIDDEN_SCALE);
  }
}
