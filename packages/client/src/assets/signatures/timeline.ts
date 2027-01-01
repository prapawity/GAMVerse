import { ART_VOXELS_PER_M, PERSON_SKELETON, type PersonPose } from "@gammyverse/shared";
import { FIRST } from "./first";
import { MIDDLE } from "./middle";
import { LAST } from "./last";
import type { Cue, Layer, Pose, Sequence } from "./sequence";

export const LOOP_S = 3;
const SPRITE_FPS = 18;
const PREFIX = "character-supplied-";
const moves: Record<string, Sequence> = { ...FIRST, ...MIDDLE, ...LAST };
export const sequenceFor = (id?: string) => id?.startsWith(PREFIX) ? moves[id.slice(PREFIX.length)] : undefined;
const rest = (t: number): Pose => [t,0,0,0,0,0,0,0,0];
const TAU = 2*Math.PI;
const poseCache = new WeakMap<Sequence, Pose[]>();
/** Keep the nearest equivalent heading when a full turn settles back to zero. */
export function posesOf(seq: Sequence): Pose[] {
  const cached = poseCache.get(seq);
  if (cached) return cached;
  let heading = 0;
  const poses = [rest(0), ...seq.poses, rest(LOOP_S)].map(([t,r,l,p,yaw,...tail]): Pose => {
    heading = yaw + TAU*Math.round((heading-yaw)/TAU);
    return [t,r,l,p,heading,...tail];
  });
  poseCache.set(seq,poses);
  return poses;
}

// The choreography uses a human shoulder height. Scale hand-level cues to the short voxel
// torso, while keeping floor hits at zero and preserving overhead travel.
const REFERENCE_SHOULDER_M = 1.05;
const SHOULDER_M = PERSON_SKELETON.armR.at[1] / ART_VOXELS_PER_M;
const rigHeight = (y:number) => y - Math.min(1, Math.max(0,y/REFERENCE_SHOULDER_M)) * (REFERENCE_SHOULDER_M-SHOULDER_M);
export function cuesOf([,,, ...keys]: Layer): Cue[] {
  return keys.map(([t,x,y,z,s,rx=0,ry=0,rz=0,sy=s,sz=s]) => [t,x,rigHeight(y),z,s,rx,ry,rz,sy,sz]);
}

type Key = readonly [number,...(number | undefined)[]];
/** Interpolate unwrapped angles so long spins keep their authored direction. */
export function sample(keys: readonly Key[], t: number, count: number) {
  let i = 1;
  while (i < keys.length - 1 && keys[i]![0] < t) i++;
  const a = keys[i-1]!, b = keys[i]!;
  const f = Math.max(0, Math.min(1, (t-a[0]) / (b[0]-a[0])));
  return Array.from({length: count}, (_,j) => (a[j] ?? 0) * (1-f) + (b[j] ?? 0) * f);
}

export function jointsAt(key: Key): PersonPose {
  const [,r=0,l=0,p=0,yaw=0,kr=0,kl=0,h=0,z=0,yr=0,yl=0,roll=0] = key;
  const bend = (angle: number) => -0.42 * Math.sin(Math.min(Math.PI, Math.abs(angle)*2));
  const crouch = Math.min(0.85, Math.max(0,-h*4));
  return {
    body: { turn: [p,yaw,roll], shift: [0,h*ART_VOXELS_PER_M,z*ART_VOXELS_PER_M] },
    head: { turn: [-p*0.55,-Math.sin(yaw)*0.5,-roll*0.35] },
    armR: { turn: [r,yr,0] }, armL: { turn: [l,yl,0] },
    foreR: { turn: [bend(r),0,0] }, foreL: { turn: [bend(l),0,0] },
    legR: { turn: [kr-crouch*0.5,0,0] }, legL: { turn: [kl-crouch*0.5,0,0] },
    shinR: { turn: [crouch+Math.max(0,kr)*0.38,0,0] }, shinL: { turn: [crouch+Math.max(0,kl)*0.38,0,0] },
  };
}

export function signatureFrame(id: string | undefined, elapsedS?: number) {
  if (elapsedS === undefined || !Number.isFinite(elapsedS) || elapsedS < 0) return;
  const sequence = sequenceFor(id);
  if (!sequence) return;
  const frame = Math.floor((elapsedS % LOOP_S)*SPRITE_FPS);
  const values = sample(posesOf(sequence), frame/SPRITE_FPS, 12);
  return { id: "signature-" + frame, pose: jointsAt([0,...values.slice(1)]) };
}
