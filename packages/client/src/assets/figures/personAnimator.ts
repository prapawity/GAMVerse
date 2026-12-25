import * as THREE from "three";
import { ART_VOXELS_PER_M, CLOTH_JOINTS, clothPose, handThing, PALM, PERSON_EXTRAS, PERSON_JOINTS, PERSON_SKELETON, personMoment, poseOf, showsExtra, type HandThingId, type PersonActivity, type PersonExtra, type PersonPose } from "@gammyverse/shared";
import { FigureJoints } from "./figureJoints";
import { heldThingMesh } from "./heldThing";

/** From the right elbow, where the forearm's bone lies, to the palm. */
const TO_PALM = new THREE.Vector3(...PALM).sub(new THREE.Vector3(...PERSON_SKELETON.foreR.at)).multiplyScalar(1 / ART_VOXELS_PER_M);

/** Moves one copy of a person's figure by the shared poses. Allocates only the small pose object per frame. */
export class PersonAnimator {
  private readonly joints: FigureJoints<PersonExtra>;
  private readonly mixer: THREE.AnimationMixer | null;
  private readonly move: THREE.AnimationAction | null;
  private thing: { key: string; mesh: THREE.Mesh } | null = null;
  /** Different per person, so that a crowd does not breathe in step. */
  private readonly shift = Math.random();
  private seconds = 0;

  constructor(model: THREE.Object3D, signature?: THREE.AnimationClip) {
    this.joints = new FigureJoints(model, [...PERSON_JOINTS, ...CLOTH_JOINTS, "held"], PERSON_EXTRAS);
    this.mixer = signature ? new THREE.AnimationMixer(model) : null;
    this.move = signature && this.mixer ? this.mixer.clipAction(signature) : null;
  }

  /** @param lively false holds the pose still: "reduce motion", or idle movement switched off. */
  update(activity: PersonActivity, deltaS: number, lively = true): void {
    const signature = this.move && activity.dancing && activity.motion === "stand";
    if (signature) {
      if (!this.move!.isRunning()) this.move!.reset().play();
      this.mixer!.update(lively ? deltaS : 0);
      this.joints.flow("signature", deltaS);
      this.carry(undefined, false);
      return;
    }
    // Stopping puts every bone back to where it was, effects hidden.
    if (this.move?.isRunning()) this.move.stop();
    if (lively) this.seconds += deltaS;
    // Every pose starts at rest with open eyes; a clock that stops anywhere could stop in the middle of a blink.
    const moment = personMoment(activity, lively ? this.seconds : 0, lively ? this.shift : 0), blend = this.joints.flow(`${moment.clip.id}+${moment.upper?.clip.id ?? ""}`, deltaS);
    const pose = poseOf(moment);
    this.carry(moment.thing, pose.inUse === true);
    this.write(pose, blend);
  }

  private write(pose: PersonPose, blend: number): void {
    for (const name of PERSON_JOINTS) this.joints.pose(name, pose[name], blend);
    for (const name of CLOTH_JOINTS) this.joints.pose(name, clothPose(name, pose), blend);
    this.joints.pose("held", { turn: pose.held }, blend);
    const arm = this.joints.bone("armR"), fore = this.joints.bone("foreR"), held = this.joints.bone("held");
    // The palm follows from the bones as they are now, so the thing stays in the hand while one pose flows into the next.
    if (arm && fore && held) held.position.copy(TO_PALM).applyQuaternion(fore.quaternion).add(fore.position).applyQuaternion(arm.quaternion).add(arm.position);
    this.joints.showExtras((extra) => showsExtra(extra, pose));
  }

  private carry(id: HandThingId | undefined, inUse: boolean): void {
    const key = id ? `${id}${inUse && handThing(id)?.inUse ? "!" : ""}` : "", hand = this.joints.bone("held");
    if (key === (this.thing?.key ?? "") || !hand) return;
    this.thing?.mesh.removeFromParent();
    this.thing = id ? { key, mesh: heldThingMesh(id, key.endsWith("!")) } : null;
    if (this.thing) hand.add(this.thing.mesh);
  }

  dispose(): void { this.mixer?.stopAllAction(); if (this.mixer) this.mixer.uncacheRoot(this.mixer.getRoot()); }
}
/** The bones a figure must have to be moved by this class. */
export const isPersonFigure = (model: THREE.Object3D) => model.userData.trueSize === true && Object.keys(PERSON_SKELETON).every((name) => model.getObjectByName(name));
