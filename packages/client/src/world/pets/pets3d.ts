import * as THREE from "three";
import type { GroundHeight } from "@gammyverse/shared";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import { PetAnimator } from "../../assets/figures/petAnimator";
import { loadPetModel } from "../../assets/figures/petRig";
import { castIntoSunShadow, type MovingShades } from "../surfaces/movingShades";
import { PetCompanions, type PetOwner } from "./petCompanion";

const PET_HALF_WIDTH_M = 0.2, PET_HALF_LENGTH_M = 0.34, PET_HEIGHT_M = 0.5;
type ShownPet = { petId: string; root: THREE.Group; animator: PetAnimator | null };
export type PetFrame = {
  deltaS: number; heightAt: GroundHeight;
  /** False under "reduce motion": nothing moves by itself. */
  motion: boolean;
  /** Whether resting pets breathe and blink. */
  idle: boolean;
  /** Puts pets beside their owners at once, for the first frame after the 2D map. */
  atOnce: boolean;
};

/** The pets of all people in the 3D world. */
export class Pets3d {
  private readonly companions = new PetCompanions();
  private readonly shown = new Map<string, ShownPet>();
  constructor(private readonly scene: THREE.Object3D, private readonly load: (petId: string) => Promise<THREE.Group> = loadPetModel) {}

  has(ownerId: string): boolean { return this.shown.has(ownerId); }
  /** One frame of somebody's pet; without a pet id the old one goes. */
  update(ownerId: string, petId: string, owner: PetOwner, { deltaS, heightAt, motion, idle, atOnce }: PetFrame): void {
    this.companions.update(ownerId, petId, owner, deltaS, heightAt, atOnce);
    if (this.shown.get(ownerId)?.petId !== petId) { this.remove(ownerId); if (petId) this.appear(ownerId, petId); }
    const pet = this.companions.get(ownerId), shown = this.shown.get(ownerId);
    if (!pet || !shown) return;
    shown.root.position.set(pet.x, pet.groundM, pet.z);
    shown.root.rotation.y = pet.rotation;
    shown.animator?.update(pet, deltaS, motion && (idle || pet.clip === "happy"));
  }
  /** Adds the shades of all pets of this frame. */
  shade(shades: MovingShades): void {
    for (const [id, { animator }] of this.shown) {
      const pet = this.companions.get(id);
      if (pet && animator) shades.add({ x: pet.x, z: pet.z, groundM: pet.groundM, aboveM: 0, halfWidthM: PET_HALF_WIDTH_M, halfLengthM: PET_HALF_LENGTH_M, heightM: PET_HEIGHT_M, rotation: pet.rotation });
    }
  }
  keepOnly(owners: { has(id: string): boolean }): void {
    this.companions.keepOnly(owners);
    for (const id of [...this.shown.keys()]) if (!owners.has(id)) this.remove(id);
  }
  dispose(): void { this.keepOnly(new Map()); }

  private appear(ownerId: string, petId: string): void {
    const pet: ShownPet = { petId, root: new THREE.Group(), animator: null };
    this.shown.set(ownerId, pet);
    this.scene.add(pet.root);
    this.load(petId).then((template) => {
      // Its owner may have left or chosen another one by now.
      if (this.shown.get(ownerId) !== pet) return;
      const model = SkeletonUtils.clone(template);
      castIntoSunShadow(model, false);
      pet.animator = new PetAnimator(model);
      pet.root.add(model);
    }).catch((error: unknown) => console.warn(`Could not build pet ${petId}.`, error));
  }
  private remove(ownerId: string): void {
    const pet = this.shown.get(ownerId);
    if (!pet) return;
    pet.root.removeFromParent();
    // The mesh belongs to all copies; only the bones are this pet's own.
    pet.root.traverse((node) => { if (node instanceof THREE.SkinnedMesh) node.skeleton.dispose(); });
    this.shown.delete(ownerId);
  }
}
