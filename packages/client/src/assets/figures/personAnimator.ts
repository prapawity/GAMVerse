import * as THREE from "three";
import { ART_VOXELS_PER_M, movedBack, PERSON_JOINTS, PERSON_SKELETON, personMoment, placePerson, poseOf, type JointPose, type PersonActivity, type PersonPose } from "@gammyverse/shared";
import { HIDDEN_SCALE, SHOWN_SCALE } from "./figureRig";

const METRE = 1 / ART_VOXELS_PER_M;
/** Time in which one pose flows into the next. */
const FADE_S = 0.18;
const FACES = ["closed", "happy", "mouth"] as const;

type MovingBone = { bone: THREE.Bone; rest: THREE.Vector3; fromTurn: THREE.Quaternion; fromPlace: THREE.Vector3 };
const euler = new THREE.Euler(), turn = new THREE.Quaternion(), place = new THREE.Vector3();

/** Moves one copy of a person's figure by the shared poses. Allocates only the small pose object per frame. */
export class PersonAnimator {
  private readonly joints: ReadonlyMap<string, MovingBone>;
  private readonly faces: ReadonlyMap<string, THREE.Object3D>;
  private readonly mixer: THREE.AnimationMixer | null;
  private readonly move: THREE.AnimationAction | null;
  private shown = "";
  private faded = 1;
  /** Different per person, so that a crowd does not breathe in step. */
  private readonly shift = Math.random();
  private seconds = 0;

  constructor(model: THREE.Object3D, signature?: THREE.AnimationClip) {
    const find = (name: string) => model.getObjectByName(name) as THREE.Bone | undefined;
    this.joints = new Map([...PERSON_JOINTS, "held"].flatMap((name) => {
      const bone = find(name);
      return bone ? [[name, { bone, rest: bone.position.clone(), fromTurn: bone.quaternion.clone(), fromPlace: bone.position.clone() }] as const] : [];
    }));
    this.faces = new Map(FACES.flatMap((name) => { const bone = find(name); return bone ? [[name, bone] as const] : []; }));
    this.mixer = signature ? new THREE.AnimationMixer(model) : null;
    this.move = signature && this.mixer ? this.mixer.clipAction(signature) : null;
  }

  /** @param lively false holds the pose still: "reduce motion", or idle movement switched off. */
  update(activity: PersonActivity, deltaS: number, lively = true): void {
    const signature = this.move && activity.dancing && activity.motion === "stand";
    if (signature) {
      if (!this.move!.isRunning()) this.move!.reset().play();
      this.mixer!.update(lively ? deltaS : 0);
      this.shown = "signature";
      return;
    }
    // Stopping puts every bone back to where it was, effects hidden.
    if (this.move?.isRunning()) this.move.stop();
    if (lively) this.seconds += deltaS;
    // Every pose starts at rest with open eyes; a clock that stops anywhere could stop in the middle of a blink.
    const moment = personMoment(activity, lively ? this.seconds : 0, lively ? this.shift : 0), name = `${moment.clip.id}+${moment.upper?.clip.id ?? ""}`;
    if (name !== this.shown) {
      for (const { bone, fromTurn, fromPlace } of this.joints.values()) { fromTurn.copy(bone.quaternion); fromPlace.copy(bone.position); }
      this.faded = this.shown ? 0 : 1;
      this.shown = name;
    }
    this.faded = Math.min(1, this.faded + deltaS / FADE_S);
    this.write(poseOf(moment), this.faded * this.faded * (3 - 2 * this.faded));
  }

  private write(pose: PersonPose, blend: number): void {
    for (const name of PERSON_JOINTS) this.turnBone(name, pose[name], blend);
    const { body, held } = placePerson(pose), palm = movedBack(body, [held[9], held[10], held[11]]);
    this.turnBone("held", { turn: pose.held, shift: palm }, 1);
    for (const [name, bone] of this.faces) bone.scale.setScalar((name === "mouth" ? pose.mouth : pose.eyes === name) ? SHOWN_SCALE : HIDDEN_SCALE);
  }

  private turnBone(name: string, pose: JointPose | undefined, blend: number): void {
    const joint = this.joints.get(name);
    if (!joint) return;
    const [ax, ay, az] = pose?.turn ?? NONE, [x, y, z] = pose?.shift ?? NONE;
    turn.setFromEuler(euler.set(ax, ay, az, "YXZ"));
    place.set(joint.rest.x + x * METRE, joint.rest.y + y * METRE, joint.rest.z + z * METRE);
    if (blend >= 1) { joint.bone.quaternion.copy(turn); joint.bone.position.copy(place); return; }
    joint.bone.quaternion.slerpQuaternions(joint.fromTurn, turn, blend);
    joint.bone.position.lerpVectors(joint.fromPlace, place, blend);
  }

  dispose(): void { this.mixer?.stopAllAction(); if (this.mixer) this.mixer.uncacheRoot(this.mixer.getRoot()); }
}
const NONE = [0, 0, 0] as const;
/** The bones a figure must have to be moved by this class. */
export const isPersonFigure = (model: THREE.Object3D) => model.userData.trueSize === true && Object.keys(PERSON_SKELETON).every((name) => model.getObjectByName(name));
