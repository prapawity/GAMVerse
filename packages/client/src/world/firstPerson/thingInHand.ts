import * as THREE from "three";
import { handThing, personMoment, poseOf, type PersonActivity } from "@gammyverse/shared";
import { heldThingMesh } from "../../assets/figures/heldThing";
import type { FirstPersonHands } from "./hands";

/** Local metres before HANDS_SCALE, small enough to stay below the eyes even in the drinking pose. */
export const MAX_HAND_THING_EXTENT_M = 0.38, MAX_HAND_THING_ABOVE_PALM_M = 0.22, MAX_HAND_THING_DEPTH_FROM_PALM_M = 0.14;
const NEAR_FACE_EXTENT_M = 0.22, NEAR_FACE_ABOVE_PALM_M = 0.12, NEAR_FACE_DEPTH_M = 0.08, PHONE_ABOVE_PALM_M = 0.04;
const NO_THING = "";

/** Uses the same shared mesh resources as other people's held things, creating a mesh only when its identity changes. */
export class ThingInHand {
  private key = NO_THING;
  private selected = "";
  private motion: PersonActivity["motion"] | undefined;
  private working = false;
  private dancing = false;
  private handRaised = false;
  private mesh: THREE.Mesh | null = null;
  update(hands: Pick<FirstPersonHands, "hold">, activity: PersonActivity, seconds: number, visible: boolean): void {
    if (!visible) { this.clear(hands); return; }
    if (!activity.gesture && (activity.thing ?? "") === this.selected && activity.motion === this.motion && Boolean(activity.working) === this.working && Boolean(activity.dancing) === this.dancing && Boolean(activity.handRaised) === this.handRaised) return;
    const moment = personMoment(activity, seconds), id = moment.thing;
    const inUse = Boolean(id && handThing(id)?.inUse && poseOf(moment).inUse), nearFace = Boolean(activity.gesture && activity.gesture.id !== "phone-call"), key = id ? `${id}${inUse ? "!" : ""}${nearFace ? "@near" : ""}` : NO_THING;
    this.selected = activity.gesture ? "\0" : activity.thing ?? "";
    this.motion = activity.motion; this.working = Boolean(activity.working); this.dancing = Boolean(activity.dancing); this.handRaised = Boolean(activity.handRaised);
    if (key === this.key) return;
    this.key = key;
    this.mesh = id ? heldThingMesh(id, inUse) : null;
    if (this.mesh) {
      const shape = this.mesh.geometry;
      if (!shape.boundingBox) shape.computeBoundingBox();
      // The shared phone lies along a figure's forearm. Turn its screen toward one's own eyes and lift it out of the fingers.
      if (id === "phone") { this.mesh.rotation.x = -Math.PI / 2; this.mesh.position.y = PHONE_ABOVE_PALM_M; }
      this.mesh.updateMatrix();
      const box = shape.boundingBox!.clone().applyMatrix4(new THREE.Matrix4().makeRotationX(this.mesh.rotation.x));
      const extent = Math.max(box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z);
      const maxExtent = nearFace ? NEAR_FACE_EXTENT_M : MAX_HAND_THING_EXTENT_M, maxAbove = nearFace ? NEAR_FACE_ABOVE_PALM_M : MAX_HAND_THING_ABOVE_PALM_M, maxDepth = nearFace ? NEAR_FACE_DEPTH_M : MAX_HAND_THING_DEPTH_FROM_PALM_M;
      this.mesh.scale.setScalar(Math.min(1, maxExtent / Math.max(extent, Number.EPSILON), (maxAbove - this.mesh.position.y) / Math.max(box.max.y, Number.EPSILON), maxDepth / Math.max(Math.abs(box.min.z), Math.abs(box.max.z), Number.EPSILON)));
      this.mesh.frustumCulled = false;
    }
    hands.hold(this.mesh);
  }
  private clear(hands: Pick<FirstPersonHands, "hold">): void {
    if (this.mesh) hands.hold(null);
    this.mesh = null; this.key = NO_THING; this.selected = "\0"; this.motion = undefined;
  }
}
