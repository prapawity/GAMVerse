import * as THREE from "three";
import { ART_VOXELS_PER_M, type JointPose } from "@gammyverse/shared";
import { HIDDEN_SCALE, SHOWN_SCALE } from "./figureRig";

const METRE = 1 / ART_VOXELS_PER_M;
/** Time in which one pose flows into the next. */
const FADE_S = 0.18;
const NONE = [0, 0, 0] as const;

type MovingBone = { bone: THREE.Object3D; rest: THREE.Vector3; fromTurn: THREE.Quaternion; fromPlace: THREE.Vector3 };
const euler = new THREE.Euler(), turn = new THREE.Quaternion(), place = new THREE.Vector3();

/** The bones of one copy of a figure, moved by the shared poses: people and pets alike. Allocates nothing per frame. */
export class FigureJoints<Extra extends string> {
  private readonly bones: ReadonlyMap<string, MovingBone>;
  private readonly extras: readonly (readonly [Extra, THREE.Object3D])[];
  private shown = "";
  private faded = 1;

  constructor(model: THREE.Object3D, joints: readonly string[], extras: readonly Extra[]) {
    this.bones = new Map(joints.flatMap((name) => {
      const bone = model.getObjectByName(name);
      return bone ? [[name, { bone, rest: bone.position.clone(), fromTurn: bone.quaternion.clone(), fromPlace: bone.position.clone() }] as const] : [];
    }));
    this.extras = extras.flatMap((name) => { const bone = model.getObjectByName(name); return bone ? [[name, bone] as const] : []; });
  }

  bone(name: string): THREE.Object3D | undefined { return this.bones.get(name)?.bone; }

  /** Says which movement is shown now. A new one starts from where the bones are. Returns how far it has taken over, 0..1. */
  flow(movement: string, deltaS: number): number {
    if (movement !== this.shown) {
      for (const { bone, fromTurn, fromPlace } of this.bones.values()) { fromTurn.copy(bone.quaternion); fromPlace.copy(bone.position); }
      this.faded = this.shown ? 0 : 1;
      this.shown = movement;
    }
    this.faded = Math.min(1, this.faded + deltaS / FADE_S);
    return this.faded * this.faded * (3 - 2 * this.faded);
  }

  /** @param blend what `flow` returned. */
  pose(name: string, pose: JointPose | undefined, blend: number): void {
    const joint = this.bones.get(name);
    if (!joint) return;
    const [ax, ay, az] = pose?.turn ?? NONE, [x, y, z] = pose?.shift ?? NONE;
    turn.setFromEuler(euler.set(ax, ay, az, "YXZ"));
    place.set(joint.rest.x + x * METRE, joint.rest.y + y * METRE, joint.rest.z + z * METRE);
    joint.bone.quaternion.slerpQuaternions(joint.fromTurn, turn, blend);
    joint.bone.position.lerpVectors(joint.fromPlace, place, blend);
  }

  /** Closed eyes, open mouths, tears: shows those that belong to the pose. */
  showExtras(shows: (extra: Extra) => boolean): void {
    for (const [extra, bone] of this.extras) bone.scale.setScalar(shows(extra) ? SHOWN_SCALE : HIDDEN_SCALE);
  }
}
