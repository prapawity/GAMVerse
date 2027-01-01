import * as THREE from "three";
import { PERSON_JOINTS, SUPPLIED_ACTIONS } from "@gammyverse/shared";
import { move, FX_HIDDEN_SCALE, type AvatarBox, type HeroMove } from "./heroAvatars";
import { suppliedMoveGeometry } from "./suppliedMoveGeometry";
import { cuesOf, jointsAt, LOOP_S, jointKeys, sequenceFor } from "./signatures/timeline";
import { isPhysicalProp, type Sequence } from "./signatures/sequence";

const effectBone = (index: number) => `fx${index + 1}` as const;
const PIVOT_M = 0.75;
type Key = readonly [number, ...number[]];

/** Add intermediate keys to preserve revolutions beyond the shortest quaternion arc. */
function rotations(name: string, keys: Key[]) {
  const times: number[] = [], values: number[] = [];
  const q = new THREE.Quaternion(), e = new THREE.Euler();
  keys.forEach((end,i) => {
    const start = keys[i-1] ?? end;
    const steps = Math.max(1, ...[1,2,3].map(j => Math.ceil(Math.abs(end[j]!-start[j]!)/(Math.PI/2))));
    for (let k=1;k<=steps;k++) {
      const at = (j:number) => start[j]!+(end[j]!-start[j]!)*k/steps;
      times.push(at(0));
      values.push(...q.setFromEuler(e.set(at(1),at(2),at(3),"YXZ")).toArray());
    }
  });
  // q and -q describe the same orientation. Match the initial representation at the seam.
  values.splice(-4,4,...values.slice(0,4));
  return new THREE.QuaternionKeyframeTrack(name+".quaternion", times, values);
}

function tracks(sequence: Sequence): THREE.KeyframeTrack[] {
  const poses = jointKeys(sequence);
  const frames = poses.map((pose,i) => jointsAt(i === poses.length-1 ? poses[0]! : pose));
  const tracks: THREE.KeyframeTrack[] = PERSON_JOINTS.map(name => rotations(name,
    frames.map((frame,i) => name === "body" ? [poses[i]![0], poses[i]![3], poses[i]![4], poses[i]![11] ?? 0] : [poses[i]![0], ...frame[name]!.turn!])));
  tracks.push(move("body","position",poses.map(p => [p[0],p[12] ?? 0,p[7],p[8]])));
  sequence.layers.forEach((layer,i) => {
    const bone = effectBone(i), keys = cuesOf(layer, sequence);
    // Bind transforms are identical on either side of the loop, even for travelling projectiles.
    const active = keys.filter(([t]) => t>0 && t<LOOP_S);
    const times = [0,...active.map(k=>k[0]),LOOP_S];
    const hidden = [FX_HIDDEN_SCALE,FX_HIDDEN_SCALE,FX_HIDDEN_SCALE];
    const scales = active.flatMap(k => [k[4],k[8]!,k[9]!].map(s=>Math.max(FX_HIDDEN_SCALE,s)));
    tracks.push(new THREE.VectorKeyframeTrack(bone+".scale", times, [...hidden,...scales,...hidden]));
    const first = keys[0]!, last = keys[keys.length-1]!;
    const coords: Key[] = keys.map(k=>[k[0],k[1],k[2],k[3]]);
    const angles: Key[] = keys.map(k=>[k[0],k[5]!,k[6]!,k[7]!]);
    // A hidden key before/after the motion lets the layer return without drifting while visible.
    if (first[0] > 0) { coords.unshift([0,0,PIVOT_M,0]); angles.unshift([0,0,0,0]); }
    if (last[0] < LOOP_S) { coords.push([LOOP_S,0,PIVOT_M,0]); angles.push([LOOP_S,0,0,0]); }
    for (const path of [coords,angles]) {
      const end = path.length-1;
      if (last[0] === LOOP_S) path.splice(end,0,[LOOP_S-0.0001,...path[end]!.slice(1)]);
      path[path.length-1] = [LOOP_S,...path[0]!.slice(1)];
    }
    tracks.push(new THREE.VectorKeyframeTrack(bone+".position",coords.map(k=>k[0]),coords.flatMap(k=>k.slice(1))),rotations(bone,angles));
  });
  return tracks;
}

export function suppliedHeroMoves(): Record<string,HeroMove> {
  return Object.fromEntries(Object.keys(SUPPLIED_ACTIONS).map(id => {
    const sequence = sequenceFor(id)!;
    const fx: HeroMove["fx"] = {};
    sequence.layers.forEach((layer,i)=>{
      const bone = effectBone(i);
      fx[bone] = { solid: isPhysicalProp(layer[0]), pivot:[0,PIVOT_M,0], get boxes(): AvatarBox[] {
        return suppliedMoveGeometry(layer).map(([x,y,z,w,h,d,c])=>[x,PIVOT_M+y-h/2,z,w,h,d,c,bone]);
      }};
    });
    return [id, {fx, dance:()=>tracks(sequence)}];
  }));
}
