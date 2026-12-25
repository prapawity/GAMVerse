import type { GroundHeight, PetActivity, PetClipId } from "@gammyverse/shared";
import { GroundFollower } from "../groundFollower";
import { petFollowTarget, updatePetFollowPosition } from "../petFollowPosition";

// What a pet does beside its owner, the same in the 2D map and in 3D. It is only for show: the server knows which pet
// somebody has, and each browser lets it walk by itself.

export type PetOwner = { x: number; z: number; rotation: number; /** Sits or lies down. */ resting: boolean; dancing: boolean };

/** Owners who turn on the spot or take half a step do not send their pet running. */
const LEASH_M = 0.75, ARRIVED_M = 0.04;
/** Farther away than this it does not run after its owner but is simply there again. */
const LOST_M = 9;
const WALKS_FROM_M_PER_S = 0.2, RUNS_FROM_M_PER_S = 5.2;
/** Distance of one round of steps, and how many of them small legs manage. */
const STRIDE_M = { walk: 1, run: 1.8 } as const, MAX_STRIDES_PER_S = { walk: 2.4, run: 3.2 } as const;
const TURN_PER_S = 9;
/** Two happy jumps when it appears. */
const GREETING_S = 1.6;
/** Time without a step until it sits down, and until it sleeps; sooner beside an owner who sits. */
const SITS_AFTER_S = { up: 7, resting: 1.5 } as const, SLEEPS_AFTER_S = { up: 50, resting: 20 } as const;

export class PetCompanion implements PetActivity {
  x: number;
  z: number;
  rotation: number;
  /** Height of the ground under it, climbed step by step. */
  groundM = 0;
  clip: PetClipId = "happy";
  stride = 0;
  private following = false;
  private stillS = 0;
  private greetingS = GREETING_S;

  constructor(readonly petId: string, private readonly ownerId: string, owner: PetOwner) {
    ({ x: this.x, z: this.z } = petFollowTarget(owner, owner.rotation, ownerId));
    this.rotation = owner.rotation;
  }

  /** One frame. @returns whether the pet moved or began something else */
  update(owner: PetOwner, deltaS: number, atOnce = false): boolean {
    const { x, z, rotation, clip } = this, target = petFollowTarget(owner, owner.rotation, this.ownerId), gapM = Math.hypot(target.x - x, target.z - z), jumps = atOnce || gapM > LOST_M;
    if (gapM > LEASH_M) this.following = true;
    if (this.following || jumps) updatePetFollowPosition(this, target, deltaS, jumps);
    if (jumps || gapM < ARRIVED_M) this.following = false;
    const wayM = jumps ? 0 : Math.hypot(this.x - x, this.z - z), speed = deltaS > 0 ? wayM / deltaS : 0;
    this.greetingS = Math.max(0, this.greetingS - deltaS);
    if (speed > WALKS_FROM_M_PER_S) {
      const gait = speed > RUNS_FROM_M_PER_S ? "run" : "walk";
      this.stride = (this.stride + Math.min(wayM / STRIDE_M[gait], deltaS * MAX_STRIDES_PER_S[gait])) % 1;
      this.stillS = 0;
      this.clip = gait;
    } else {
      this.stillS += deltaS;
      this.clip = this.stillClip(owner);
    }
    this.turnTo(speed > WALKS_FROM_M_PER_S ? Math.atan2(this.x - x, this.z - z) : owner.rotation, jumps ? Infinity : deltaS);
    return x !== this.x || z !== this.z || rotation !== this.rotation || clip !== this.clip;
  }

  private stillClip({ dancing, resting }: PetOwner): PetClipId {
    if (dancing || this.greetingS > 0) return "happy";
    const near = resting ? "resting" : "up";
    return this.stillS > SLEEPS_AFTER_S[near] ? "sleep" : this.stillS > SITS_AFTER_S[near] ? "sit" : "stand";
  }

  private turnTo(wanted: number, deltaS: number): void {
    const gap = Math.atan2(Math.sin(wanted - this.rotation), Math.cos(wanted - this.rotation)), step = 1 - Math.exp(-TURN_PER_S * deltaS);
    this.rotation = Math.abs(gap) < TURNED_RAD ? wanted : this.rotation + gap * step;
  }
}
const TURNED_RAD = 0.01;

/** The pets of everybody on the map. */
export class PetCompanions {
  private readonly pets = new Map<string, PetCompanion>();
  private readonly climbing = new GroundFollower();

  get(ownerId: string): PetCompanion | undefined { return this.pets.get(ownerId); }
  /** Lets somebody's pet live one frame. @returns whether it has to be drawn again */
  update(ownerId: string, petId: string | undefined, owner: PetOwner, deltaS: number, heightAt?: GroundHeight, atOnce = false): boolean {
    let pet = this.pets.get(ownerId);
    if (pet && pet.petId === petId) {
      const moved = pet.update(owner, deltaS, atOnce);
      return this.climb(ownerId, pet, deltaS, heightAt) || moved;
    }
    if (pet) this.forget(ownerId);
    if (!petId) return pet !== undefined;
    this.pets.set(ownerId, pet = new PetCompanion(petId, ownerId, owner));
    this.climb(ownerId, pet, deltaS, heightAt);
    return true;
  }
  /** Sends away the pets of people who left. @returns whether there were any */
  keepOnly(owners: { has(id: string): boolean }): boolean {
    const gone = [...this.pets.keys()].filter((id) => !owners.has(id));
    gone.forEach((id) => this.forget(id));
    return gone.length > 0;
  }
  clear(): void { this.pets.clear(); this.climbing.clear(); }

  private forget(ownerId: string): void { this.pets.delete(ownerId); this.climbing.forget(ownerId); }
  private climb(id: string, pet: PetCompanion, deltaS: number, heightAt?: GroundHeight): boolean {
    const before = pet.groundM;
    pet.groundM = heightAt ? this.climbing.follow(id, heightAt(pet.x, pet.z), deltaS) : 0;
    return before !== pet.groundM;
  }
}
