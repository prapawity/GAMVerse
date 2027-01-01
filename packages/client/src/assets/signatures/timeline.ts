import { ART_VOXELS_PER_M, PALM, PERSON_SKELETON, moved, placementOf, type PersonPose, type Vec3 } from "@gammyverse/shared";
import { PIRATES } from "./pirates";
import { footwork } from "./movement";
import { FIRST } from "./first";
import { MIDDLE } from "./middle";
import { LAST } from "./last";
import { EXTRAS } from "./props";
import { anchorOf, type Cue, type Grip, type Layer, type Pose, type Sequence } from "./sequence";

export const LOOP_S = 3;
const SPRITE_FPS = 18;
export const signatureTime = (elapsedS: number) => Math.floor((elapsedS % LOOP_S)*SPRITE_FPS)/SPRITE_FPS;
const PREFIX = "character-supplied-";
const moveIds = new WeakMap<Sequence,string>();
const moves: Record<string, Sequence> = { ...FIRST, ...MIDDLE, ...LAST, ...PIRATES };
for (const [id, sequence] of Object.entries(moves)) {
  moves[id] = { ...sequence, layers: [...sequence.layers, ...(EXTRAS[id] ?? [])] };
  moveIds.set(moves[id]!,id);
}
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
  const keys = footwork(moveIds.get(seq), poses, t => poseAt(poses,t));
  poseCache.set(seq,keys);
  return keys;
}

// The choreography uses a human shoulder height. Scale hand-level cues to the short voxel
// torso, while keeping floor hits at zero and preserving overhead travel.
const REFERENCE_SHOULDER_M = 1.05;
const SHOULDER_M = PERSON_SKELETON.armR.at[1] / ART_VOXELS_PER_M;
const rigHeight = (y:number) => y - Math.min(1, Math.max(0,y/REFERENCE_SHOULDER_M)) * (REFERENCE_SHOULDER_M-SHOULDER_M);
const RELEASE_BLEND_S = 0.1;
const SHIELD_CATCH_S = 2.6;
const SHIELD_RETURN_S = 0.35;
const SWINGING_TOOLS = new Set(["sword", "axe", "hammer", "tonfa", "trident", "kunai", "whip", "staff", "naginata", "mace"]);
const cueCache = new WeakMap<Layer, Cue[]>();
const attached = new WeakMap<Sequence, WeakMap<Layer, Cue[]>>();
const MOUTH_VOXELS: Vec3 = [0, PERSON_SKELETON.head.at[1]+2.5, 11];
const leftPalm: Vec3 = [-PALM[0], PALM[1], PALM[2]];

/** Subdivide turns on the same ticks as the grip path. Without these intermediate
 * rotations, quaternion interpolation can leave the hand behind during a spin. */
export function jointKeys(sequence: Sequence): Pose[] {
  const poses = posesOf(sequence);
  if (!sequence.layers.some(anchorOf)) return poses;
  const times = new Set(poses.map(p => p[0]));
  for (let i = 1; i < LOOP_S * SPRITE_FPS; i++) times.add(i/SPRITE_FPS);
  return [...times].sort((a,b) => a-b).map(t => poseAt(poses, t));
}

function poseAt(poses: Pose[], t: number): Pose {
  const values = sample(poses,t,13);
  return [t,values[1]!,values[2]!,values[3]!,values[4]!,values[5]!,values[6]!,values[7]!,values[8]!,values[9],values[10],values[11],values[12]];
}

/** Resolve the same voxel-space joint hierarchy used to draw the person. */
export function attachmentPoint(pose: PersonPose, side: Grip["side"]): Vec3 {
  const place = (bone: "body" | "head" | "armR" | "armL" | "foreR" | "foreL", point: Vec3) =>
    moved(placementOf(pose[bone], PERSON_SKELETON[bone].at), point);
  const local: Vec3 = side === "mouth" ? place("head",MOUTH_VOXELS)
    : side === "back" ? [0, PERSON_SKELETON.armR.at[1], -5]
    : side === "waist" ? [0, PERSON_SKELETON.legR.at[1], 0]
    : place(`arm${side}`, place(`fore${side}`, side === "R" ? PALM : leftPalm));
  const [x,y,z] = place("body",local);
  return [x/ART_VOXELS_PER_M,y/ART_VOXELS_PER_M,z/ART_VOXELS_PER_M];
}

/** Bake a hand path once, retaining exact author keys between sprite frames. */
export function cuesOf(layer: Layer, sequence?: Sequence): Cue[] {
  let keys = cueCache.get(layer);
  if (!keys) {
    keys = (layer.slice(3) as Cue[]).map(([t,x,y,z,s,rx=0,ry=0,rz=0,sy=s,sz=s]) => [t,x,rigHeight(y),z,s,rx,ry,rz,sy,sz]);
    cueCache.set(layer, keys);
  }
  const grip = anchorOf(layer);
  if (!sequence || !grip) return keys;
  let cache = attached.get(sequence);
  if (!cache) attached.set(sequence, cache = new WeakMap());
  const known = cache.get(layer);
  if (known) return known;
  const start = keys[0]![0], end = keys.at(-1)![0], release = grip.untilS;
  const returning = layer[0] === "starShield";
  const flail = layer[0] === "chain" && sequence.layers.find(other => other[0] === "flail");
  const weight = flail ? cuesOf(flail, sequence) : undefined;
  const swing = (grip.side === "R" || grip.side === "L") && SWINGING_TOOLS.has(layer[0])
    && !Number.isFinite(release);
  const times = new Set(keys.map(k => k[0]));
  for (const t of [release, release + RELEASE_BLEND_S, ...sequence.poses.map(p => p[0])]) {
    if (t > start && t < end) times.add(t);
  }
  for (let i = 1; i < LOOP_S * SPRITE_FPS; i++) {
    const t = i/SPRITE_FPS;
    if (t > start && t < end && (returning || t < release + RELEASE_BLEND_S)) times.add(t);
  }
  const path = [...times].sort((a,b) => a-b).map((t): Cue => {
    const cue = sample(keys!, t, 10);
    const pose = poseAt(posesOf(sequence), t);
    const joints = jointsAt(pose);
    const hand = attachmentPoint(joints, grip.side);
    if (grip.side === "mouth") {
      const [pitch,yaw,roll] = joints.head!.turn!;
      return [t,...hand,cue[4]!,cue[5]!+pose[3]+pitch,cue[6]!+pose[4]+yaw,
        cue[7]!+(pose[11]??0)+roll,cue[8],cue[9]];
    }
    if (weight) {
      // A chain's local +Z axis must end at the moving weight, even during a turn.
      const target = sample(weight, t, 10);
      const dx = target[1]! - hand[0], dy = target[2]! - hand[1], dz = target[3]! - hand[2];
      const width = Math.min(cue[4]!, target[4]! * 1.6);
      return [t,...hand,width,-Math.atan2(dy, Math.hypot(dx,dz)),Math.atan2(dx,dz),0,width,
        width > 0 ? Math.hypot(dx,dy,dz) : 0];
    }
    const free = Math.max(0, Math.min(returning ? (SHIELD_CATCH_S-t)/SHIELD_RETURN_S : 1, 1, (t-release)/RELEASE_BLEND_S));
    const at = (i: number) => hand[i]! * (1-free) + cue[i+1]! * free;
    // Long tools point up when the forearm is horizontal. Follow the shoulder
    // through anticipation, impact and recovery rather than sliding a vertical blade.
    const arm = grip.side === "R" ? pose[1] : pose[2];
    const twist = (grip.side === "R" ? pose[9] : pose[10]) ?? 0;
    const pitch = swing ? pose[3] + arm + Math.PI/2 : 0;
    const yaw = swing ? pose[4] + twist : 0;
    return [t,at(0),at(1),at(2),cue[4]!,cue[5]!+pitch,cue[6]!+yaw,cue[7],cue[8],cue[9]];
  });
  cache.set(layer,path);
  return path;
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
  const [,r=0,l=0,p=0,yaw=0,kr=0,kl=0,h=0,z=0,yr=0,yl=0,roll=0,side=0] = key;
  const bend = (angle: number) => -0.42 * Math.sin(Math.min(Math.PI, Math.abs(angle)*2));
  const crouch = Math.min(0.85, Math.max(0,-h*4));
  return {
    body: { turn: [p,yaw,roll], shift: [side*ART_VOXELS_PER_M,h*ART_VOXELS_PER_M,z*ART_VOXELS_PER_M] },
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
  return { id: "signature-" + frame, pose: jointsAt(poseAt(posesOf(sequence), frame/SPRITE_FPS)) };
}
