export const PET_FOLLOW_DISTANCE_M = 1.3;
/** Seen from above, a person hides what stands just behind them. So a pet waits to the west or the east, a little to the south. */
const SOUTH_M = 0.32, ASIDE_M = Math.sqrt(PET_FOLLOW_DISTANCE_M ** 2 - SOUTH_M ** 2);
/** The pet never comes closer to its owner than this; somebody who walks into it makes it step aside. */
export const PET_KEEPS_M = 0.65;
/** Going around its owner, it aims this far ahead on the circle. */
const AROUND_RAD = 0.7;
/** A way counts as east or west when it leads at least this much aside for every metre to the north or south. */
const SIDEWAYS = 0.6;

type Place = { x: number; z: number };
/** -1 is west of the owner, 1 east. */
export type PetSide = -1 | 1;

/** The side a pet begins on: half of all people have theirs in the west. */
export function petFollowSide(sessionId: string): PetSide {
  const seed = [...sessionId].reduce((sum, character) => sum + character.charCodeAt(0), 0);
  return seed % 2 === 0 ? -1 : 1;
}
/** Behind an owner who goes (or looks) east or west; on a way to the north or south it keeps its side. */
export const petSideBehind = (dx: number, dz: number, now: PetSide): PetSide => (Math.abs(dx) <= Math.abs(dz) * SIDEWAYS ? now : dx > 0 ? -1 : 1);
export const petFollowTarget = ({ x, z }: Place, side: PetSide): Place => ({ x: x + side * ASIDE_M, z: z + SOUTH_M });

/** Moves the pet up to `stepM` toward its place, around its owner and never through them. */
export function stepPetToward(pet: Place, target: Place, owner: Place, stepM: number): void {
  const aim = passesM(pet, target, owner) < PET_KEEPS_M ? around(pet, target, owner) : target, dx = aim.x - pet.x, dz = aim.z - pet.z, share = Math.min(1, stepM / (Math.hypot(dx, dz) || 1));
  pet.x += dx * share;
  pet.z += dz * share;
  const awayX = pet.x - owner.x, awayZ = pet.z - owner.z, awayM = Math.hypot(awayX, awayZ);
  if (awayM >= PET_KEEPS_M) return;
  pet.x = owner.x + (awayM ? awayX / awayM : 0) * PET_KEEPS_M;
  pet.z = owner.z + (awayM ? awayZ / awayM : 1) * PET_KEEPS_M;
}

/** How close the straight way from the pet to its place comes to the owner. */
function passesM(from: Place, to: Place, owner: Place): number {
  const dx = to.x - from.x, dz = to.z - from.z, long = dx * dx + dz * dz, at = long ? Math.min(1, Math.max(0, ((owner.x - from.x) * dx + (owner.z - from.z) * dz) / long)) : 0;
  return Math.hypot(from.x + dx * at - owner.x, from.z + dz * at - owner.z);
}
/** The next point on the circle around the owner. The way leads through the south, where the pet stays in sight. */
function around(pet: Place, target: Place, owner: Place): Place {
  const at = Math.atan2(pet.z - owner.z, pet.x - owner.x), left = wrapped(Math.atan2(target.z - owner.z, target.x - owner.x) - at), bySouth = Math.sign(wrapped(Math.PI / 2 - at)) || 1;
  const next = at + (Math.abs(left) < Math.PI / 2 ? Math.sign(left) : bySouth) * AROUND_RAD;
  return { x: owner.x + Math.cos(next) * PET_FOLLOW_DISTANCE_M, z: owner.z + Math.sin(next) * PET_FOLLOW_DISTANCE_M };
}
const wrapped = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
