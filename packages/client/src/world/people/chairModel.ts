import { setGhostModelOpacity } from "./ghostOpacity";
import type { Group } from "three";
import { createBoxModelObject } from "../../assets/boxModels/boxModels";
import { CHAIR_ASSET, CHAIR_SEAT_M, chairYawRad } from "./chairSeat";

const chairs = new WeakMap<Group, Group>();

/** A child follows the smoothed position and turn, even on steps. The avatar owns only the instance. */
export function showRollingChair(avatar: Group, riding: boolean, rotationOffsetRad: number, ghost = false): void {
  let chair = chairs.get(avatar);
  if (!riding) {
    if (chair?.parent) {
      setGhostModelOpacity(chair, false);
      chair.removeFromParent();
    }
    return;
  }
  if (!chair) {
    chair = createBoxModelObject(CHAIR_ASSET);
    chair.position.y = -CHAIR_SEAT_M;
    chair.children.forEach(mesh => { mesh.userData.sharedKenneyAvatarResources = true; });
    chairs.set(avatar, chair);
  }
  if (!chair.parent) avatar.add(chair);
  setGhostModelOpacity(chair, ghost);
  chair.rotation.y = chairYawRad(-rotationOffsetRad);
}
