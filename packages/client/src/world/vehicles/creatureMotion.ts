import { TRANSPORTERS, isCreatureMount, isFlyingTransporter } from "@gammyverse/shared";
import { poweredTransporterParts } from "../../assets/boxModels/expandedTransporterModels";
import { poweredPose, poweredSeatOffsetM, FLIGHT_HEIGHT_M } from "./poweredMotion";
import { creatureMountParts, LEG_BIPED_M, LEG_FRONT_M, LEG_REAR_M } from "../../assets/boxModels/creatureMountBoxModels";
import type { Box } from "../../assets/boxModels/boxModelTypes";
import { atJoint, posedPoint, rasterPart, type CreatureJoints } from "./creatureTransforms";

const TAU = Math.PI * 2, IDLE_PERIOD_S = 3.6;
const HIP_M = 0.62, KNEE_M = 0.35, ANKLE_M = 0.09, UPPER_M = HIP_M - KNEE_M, LOWER_M = KNEE_M - ANKLE_M;
const SADDLE = [0, 1.045, -0.2] as const;
const LEFT_RIGHT = [-1, 1] as const;
const profiles = {
  // Phases in contact order front L/R, rear L/R. Running bipeds use only the rear pair.
  bound: { feet: [0.48, 0.6, 0, 0.12], strideM: 2.55, maxHz: 2.45, stance: 0.34, reachM: 0.26, liftM: 0.2, riseM: 0.085 },
  run:   { feet: [0, 0, 0, 0.5], strideM: 2.1, maxHz: 2.8, stance: 0.42, reachM: 0.245, liftM: 0.195, riseM: 0.072 },
  trot:  { feet: [0, 0.5, 0.5, 0], strideM: 1.95, maxHz: 2.5, stance: 0.49, reachM: 0.21, liftM: 0.16, riseM: 0.055 },
  amble: { feet: [0.25, 0.75, 0, 0.5], strideM: 2.4, maxHz: 1.85, stance: 0.62, reachM: 0.19, liftM: 0.125, riseM: 0.045 },
} as const;

function profile(id: string) {
  switch (id) {
    case "mount-raptor": case "mount-rex": case "mount-ostrich": return profiles.run;
    case "mount-elephant": case "mount-rhino": case "mount-triceratops": case "mount-stegosaurus":
    case "mount-bison": case "mount-camel": case "mount-bear": case "mount-giraffe": case "mount-crocodile": case "mount-gorilla": return profiles.amble;
    case "mount-panda": case "mount-boar": case "mount-wolf": case "mount-fox": return profiles.trot;
    default: return profiles.bound;
  }
}
const models = new Map(TRANSPORTERS.map(t => [String(t.id), { widthM: t.widthM, parts: isCreatureMount(t.id) ? creatureMountParts(t.id, t.widthM) : poweredTransporterParts(t.id, t.widthM) }]));
export const creatureParts = (id: string) => models.get(id)?.parts ?? [];

/** Distance drives stride. Limit the rate when a network correction spans many metres. */
export function creaturePhase(id: string, phase: number, distanceM: number, deltaS: number, moving: boolean): number {
  const gait = profile(id), dt = Math.max(0, deltaS);
  return (phase + (moving ? Math.min(Math.max(0, distanceM) / gait.strideM, dt * gait.maxHz) : dt / IDLE_PERIOD_S)) % 1;
}

export function idleCreaturePhase(key: string, elapsedS: number): number {
  let seed = 0;
  for (let i = 0; i < key.length; i++) seed = (Math.imul(seed, 31) + key.charCodeAt(i)) >>> 0;
  return ((Math.imul(seed, 2654435761) >>> 0) / 4294967296 + elapsedS / IDLE_PERIOD_S) % 1;
}

export function creatureSaddleOffsetM(id: string, phase: number, moving: boolean, flight = 0): number {
  if (!isCreatureMount(id)) return poweredSeatOffsetM(id,phase,moving,flight);
  const flightHeightM = isFlyingTransporter(id) ? flight * FLIGHT_HEIGHT_M : 0;
  if (!moving) return flightHeightM + Math.sin(phase * TAU) * 0.019;
  const gait = profile(id);
  const beats = gait === profiles.bound ? 1 : 2;
  return flightHeightM + gait.riseM * (0.5 - 0.5 * Math.cos((phase * beats - 0.36) * TAU)) - 0.018;
}

/** Plant the sole during contact. On the return stroke the knee and hock fold in opposite directions. */
function leg(joints: CreatureJoints, key: string, z: number, cycle: number, gait: ReturnType<typeof profile>, riseM: number) {
  const onGround = cycle < gait.stance;
  const swing = onGround ? 0 : (cycle - gait.stance) / (1 - gait.stance);
  const forward = gait.reachM * (onGround ? 1 - 2 * cycle / gait.stance : -Math.cos(Math.PI * swing));
  const lift = gait.liftM * Math.sin(Math.PI * swing) ** 2;
  const ankleY = ANKLE_M + lift;
  const hipY = Math.min(0.565 + riseM * 0.5, ankleY + Math.sqrt((UPPER_M + LOWER_M) ** 2 - forward ** 2));
  const down = hipY - ankleY, length = Math.hypot(down, forward);
  const bend = z === LEG_REAR_M ? 1 : -1;
  const upper = -Math.atan2(forward, down) + bend * Math.acos(Math.min(1, (UPPER_M ** 2 + length ** 2 - LOWER_M ** 2) / (2 * UPPER_M * length)));
  const kneeY = hipY - UPPER_M * Math.cos(upper), kneeZ = z - UPPER_M * Math.sin(upper);
  const lower = Math.atan2(kneeZ - (z + forward), kneeY - ankleY);
  joints[key] = atJoint([0, HIP_M, z], [0, hipY, z], [upper, 0, 0]);
  joints[key + "Shin"] = atJoint([0, KNEE_M, z], [0, kneeY, kneeZ], [lower, 0, 0]);
  joints[key + "Foot"] = atJoint([0, ANKLE_M, z], [0, ankleY, z + forward], [Math.sin(TAU * swing) * 0.28, 0, 0]);
}

export function creaturePose(id: string, phase: number, moving: boolean, flight = 0) {
  if (!isCreatureMount(id)) return poweredPose(id,phase,moving,flight);
  const gait = profile(id), biped = gait === profiles.run, t = TAU * phase;
  const saddleM = creatureSaddleOffsetM(id, phase, moving, flight);
  const nod = Math.sin(t), beat = Math.sin(2 * t);
  const body = atJoint(SADDLE, [0, SADDLE[1] + saddleM, SADDLE[2]],
    [moving ? nod * (gait === profiles.bound ? 0.09 : 0.032) : 0, 0, moving ? nod * 0.036 : 0]);
  const head = [0, 0.8, 0.43] as const, tail = [0, 0.7, -0.67] as const;
  const joints: CreatureJoints = {
    body,
    head: atJoint(head, posedPoint(body, head), moving ? [0.1 + 0.12 * nod, 0.04 * beat, 0] : [0.09 * nod, 0.18 * nod, 0.035 * beat]),
    tail: atJoint(tail, posedPoint(body, tail), [moving ? 0.24 + 0.18 * beat : 0.08 * nod, (moving ? 0.32 : 0.47) * beat + 0.12 * nod, 0]),
  };
  for (const side of LEFT_RIGHT) {
    const suffix = side < 0 ? "L" : "R";
    if (id === "mount-dragon" || id === "mount-griffin" || id === "mount-pegasus") {
      const root = [side * models.get(id)!.widthM * 0.29, 1.08, -0.3] as const;
      joints["wing" + suffix] = atJoint(root, posedPoint(body, root), [0, 0, side * (moving ? 0.46 + 0.62 * nod : 0.24 * nod)]);
    }
    for (let i = biped ? 1 : 0; i < 2; i++) {
      const name = (i ? "rear" : "front") + suffix;
      const z = biped ? LEG_BIPED_M : i ? LEG_REAR_M : LEG_FRONT_M;
      const flightHeightM = isFlyingTransporter(id) ? flight * FLIGHT_HEIGHT_M : 0;
      if (moving) leg(joints, name, z, (phase + gait.feet[i * 2 + (side < 0 ? 0 : 1)]!) % 1, gait, saddleM - flightHeightM);
      else joints[name] = joints[name + "Shin"] = joints[name + "Foot"] = { position: [0, 0, 0], rotation: [0, 0, 0] };
      if (flightHeightM) for (const key of [name, name + "Shin", name + "Foot"]) {
        const transform = joints[key]!;
        joints[key] = { ...transform, position: [transform.position[0], transform.position[1] + flightHeightM, transform.position[2]] };
      }
    }
  }
  return { joints, saddleM };
}

export function creatureFrameBoxes(id: string, phase: number, moving: boolean, flight = 0): readonly Box[] {
  const { joints } = creaturePose(id, phase, moving, flight), boxes: Box[] = [];
  for (const part of creatureParts(id)) rasterPart(boxes, part.boxes, joints[part.joint]!);
  return boxes;
}
