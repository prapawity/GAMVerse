import { isFlyingTransporter, transporterKind } from "@gammyverse/shared";
import { atJoint, posedPoint, type CreatureJoints } from "./creatureTransforms";

const TAU = Math.PI * 2;
export const FLIGHT_HEIGHT_M = .65;
const FLIGHT_BLEND_PER_S = 1.4;
const WHEEL_RADIUS_M = .22;
const NEUTRAL = { position: [0,0,0] as const, rotation: [0,0,0] as const };

/** Presentation only. Altitude never changes authoritative collision or navigation. */
export function flightBlend(id: string, previous: number, deltaS: number, moving: boolean): number {
  if (!isFlyingTransporter(id)) return 0;
  const step = Math.max(0, Math.min(deltaS, .1)) * FLIGHT_BLEND_PER_S;
  return moving ? Math.min(1, previous + step) : Math.max(0, previous - step);
}

export function poweredSeatOffsetM(id: string, phase: number, moving: boolean, flight: number): number {
  return flight * FLIGHT_HEIGHT_M + (moving ? Math.sin(phase * TAU * 2) * (transporterKind(id)==="motorcycle"?.012:.006) : 0);
}

export function poweredPose(id: string, phase: number, moving: boolean, flight: number) {
  const kind=transporterKind(id), angle=phase*TAU, saddleM=poweredSeatOffsetM(id,phase,moving,flight);
  const airborne=kind==="aircraft", pitch=airborne&&moving?-.035:0;
  const body=atJoint([0,0,0],[0,saddleM,0],[pitch,0,airborne?Math.sin(angle)*.018*flight:0]);
  const joints:CreatureJoints={body};
  if(kind==="car"||kind==="motorcycle") {
    for(const side of ["L","R"])for(const end of ["F","B"]) {
      const z=kind==="motorcycle"?(end==="F"?.77:-.73):(end==="F"?.72:-.72);
      const anchor=[0,WHEEL_RADIUS_M,z] as const;
      joints[`wheel${side}${end}`]=moving?atJoint(anchor,posedPoint(body,anchor),[-angle,pitch,0]):NEUTRAL;
    }
  }
  const rotation=moving?angle*3:angle*.32;
  joints.rotor=atJoint([0,.98,0],posedPoint(body,[0,.98,0]),[0,rotation,0]);
  joints.tailRotor=atJoint([.09,.68,-.96],posedPoint(body,[.09,.68,-.96]),[rotation,0,0]);
  joints.propeller=atJoint([0,.61,1.04],posedPoint(body,[0,.61,1.04]),[pitch,0,rotation]);
  return { joints, saddleM };
}
