import type * as THREE from "three";
import { castIntoSunShadow, standingSize, type Shaded } from "../surfaces/movingShades";

type Place = { x: number; z: number };
/** As wide as the shoulders and hair: from above the big head hides anything smaller. */
const PERSON = { halfWidthM: 0.46, halfLengthM: 0.42, heightM: 1.4 };
const HORSE = { halfWidthM: 0.5, halfLengthM: 1.15, heightM: 1.9 };

export const shadeOfPerson = ({ x, z }: Place, groundM: number, feetM: number): Shaded => ({ ...PERSON, x, z, groundM, aboveM: Math.max(0, feetM - groundM), rotation: 0 });
export const shadeOfHorse = ({ x, z }: Place, groundM: number, rotation: number): Shaded => ({ ...HORSE, x, z, groundM, aboveM: 0, rotation });
export const shadeOfVehicle = (vehicle: THREE.Object3D, groundM: number): Shaded => ({ ...standingSize(vehicle), x: vehicle.position.x, z: vehicle.position.z, groundM, aboveM: Math.max(0, vehicle.position.y - groundM), rotation: vehicle.rotation.y });

/** Whoever sits on furniture stays in the sun's shadow map; everybody who can move has a shade of their own. */
export function shadowsWithout(people: ReadonlyMap<string, THREE.Object3D>, vehicles: ReadonlyMap<string, THREE.Object3D>, sits: (id: string) => boolean): void {
  for (const [id, person] of people) castIntoSunShadow(person, sits(id));
  for (const vehicle of vehicles.values()) castIntoSunShadow(vehicle, false);
}
