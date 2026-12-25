import * as THREE from "three";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import type { KenneyBlasterId } from "@gammyverse/shared";
import { boxModelFor, createBoxModelObject } from "../../assets/boxModels/boxModels";

/** Box models are metres at real size; the view model and the held toys expect one of about 1 unit. */
const TEMPLATE_SCALE = 2.2, HELD_SCALE = 0.34;

/** Toy models, each built once and shared by everybody who holds one. */
export class BlasterModels {
  private readonly templates = new Map<KenneyBlasterId, Promise<THREE.Group>>();

  private template(id: KenneyBlasterId): Promise<THREE.Group> {
    let pending = this.templates.get(id);
    if (!pending) {
      pending = Promise.resolve().then(() => {
        const model = createBoxModelObject(boxModelFor(id)!);
        model.scale.setScalar(TEMPLATE_SCALE);
        model.position.sub(new THREE.Box3().setFromObject(model).getCenter(new THREE.Vector3()));
        model.traverse((child) => { if (child instanceof THREE.Mesh) { child.castShadow = true; child.userData.sharedKenneyAvatarResources = true; } });
        return model;
      });
      this.templates.set(id, pending);
    }
    return pending;
  }

  async copy(id: KenneyBlasterId): Promise<THREE.Group> { return SkeletonUtils.clone(await this.template(id)) as THREE.Group; }

  /** Puts the toy into a grip on somebody's figure; `stillHeld` is asked once the model is there. */
  putInGrip(id: KenneyBlasterId, grip: THREE.Object3D, stillHeld: () => boolean): void {
    void this.copy(id).then((model) => {
      if (!stillHeld()) return;
      model.scale.setScalar(HELD_SCALE);
      model.rotation.y = Math.PI;
      grip.add(model);
    }).catch((error: unknown) => console.warn(`Could not load held toy ${id}.`, error));
  }
}
