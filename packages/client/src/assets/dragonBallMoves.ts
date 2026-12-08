import * as THREE from "three";
import type { AvatarBone, AvatarBox, Hero } from "./heroAvatars";

const HIDDEN = 0.0001;
type Turn = readonly [timeS: number, pitchRad: number, yawRad?: number, rollRad?: number];
type Position = readonly [timeS: number, xM: number, yM: number, zM: number];
type Scale = readonly [timeS: number, value: number];
type Move = { details: AvatarBox[]; effects: AvatarBox[]; pivot: readonly [number, number, number]; right: readonly Turn[]; left: readonly Turn[]; body: readonly Turn[]; leg: readonly Turn[]; position: readonly Position[]; visibility: readonly Scale[]; effectPosition?: readonly Position[]; spin?: boolean };
const box = (x: number, y: number, z: number, w: number, h: number, d: number, color: string, bone: AvatarBone = "body"): AvatarBox => [x, y, z, w, h, d, color, bone];
const fx = (x: number, y: number, z: number, w: number, h: number, d: number, color: string) => box(x, y, z, w, h, d, color, "fx1");
const turn = (bone: AvatarBone, keys: readonly Turn[]) => new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, keys.map(key => key[0]), keys.flatMap(([, x, y = 0, z = 0]) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, "YXZ")).toArray()));
const position = (bone: AvatarBone, keys: readonly Position[]) => new THREE.VectorKeyframeTrack(`${bone}.position`, keys.map(key => key[0]), keys.flatMap(([, x, y, z]) => [x, y, z]));
const scale = (keys: readonly Scale[]) => new THREE.VectorKeyframeTrack("fx1.scale", keys.map(key => key[0]), keys.flatMap(([, value]) => [value, value, value]));
const beam = (outer: string, inner: string): AvatarBox[] => [fx(0, 0.9, 0.64, 0.3, 0.26, 0.2, inner), fx(0, 0.9, 1.1, 0.24, 0.2, 1, outer), fx(0, 0.9, 1.12, 0.11, 0.1, 1.05, inner)];
const flicker: readonly Scale[] = [[0, HIDDEN], [1.1, HIDDEN], [1.5, 1], [2, 1.2], [2.4, HIDDEN], [3, HIDDEN]];
const MOVES: Record<string, Move> = {
  "character-anime-vegeta": {
    details: [box(0, 0.89, 0.13, 0.4, 0.1, 0.04, "#eeeae0"), box(0, 0.65, 0.16, 0.37, 0.08, 0.025, "#bca168"), box(-0.29, 0.49, 0, 0.13, 0.14, 0.15, "#e9ede9", "armL"), box(0.29, 0.49, 0, 0.13, 0.14, 0.15, "#e9ede9", "armR")],
    effects: beam("#bd72e8", "#f1c8ff"), pivot: [0, 0.9, 0.64],
    right: [[0,0],[0.6,-1.2,-0.65],[1.2,-1.2,-0.65],[1.5,-1.55,0.15],[2.2,-1.55,0.15],[3,0]], left: [[0,0],[0.6,-1.2,-0.65],[1.2,-1.2,-0.65],[1.5,-1.55,-0.15],[2.2,-1.55,-0.15],[3,0]], body: [[0,0],[0.6,0,-0.4],[1.5,0.15,0],[2.2,0.15,0],[3,0]], leg: [[0,0],[0.6,-0.45],[2.2,-0.45],[3,0]], position: [[0,0,0,0],[0.6,0,-0.1,0],[1.5,0,-0.1,0.08],[2.2,0,-0.1,0.08],[3,0,0,0]], visibility: flicker,
  },
  "character-anime-gohan": {
    details: [box(0,0.92,0.14,0.35,0.04,0.02,"#d9c9a4"), box(-0.29,0.54,0,0.12,0.09,0.15,"#d9a348","armL"), box(0.29,0.54,0,0.12,0.09,0.15,"#d9a348","armR")],
    effects: [fx(0,1.45,0.55,0.32,0.26,0.2,"#fff7b6"),fx(0,1.25,1,0.25,0.16,0.95,"#f9d55a"),fx(0,1.25,1,0.1,0.08,1,"#fff7d6")], pivot: [0,1.35,0.55],
    right: [[0,0],[0.6,-2.8,0.25],[1.2,-2.8,0.25],[1.5,-1.65,0.1],[2.2,-1.65,0.1],[3,0]], left: [[0,0],[0.6,-2.8,-0.25],[1.2,-2.8,-0.25],[1.5,-1.65,-0.1],[2.2,-1.65,-0.1],[3,0]], body: [[0,0],[0.6,-0.1],[1.5,0.25],[2.2,0.25],[3,0]], leg: [[0,0],[0.6,-0.15],[1.5,-0.45],[2.2,-0.45],[3,0]], position: [[0,0,0,0],[0.6,0,0.04,0],[1.5,0,-0.08,0.14],[2.2,0,-0.08,0.14],[3,0,0,0]], visibility: [[0,HIDDEN],[0.7,HIDDEN],[1.1,0.55],[1.5,1],[2.1,1.25],[2.45,HIDDEN],[3,HIDDEN]],
  },
  "character-anime-piccolo": {
    details: [box(0,1.24,0.17,0.31,0.035,0.025,"#326d3c"),box(-0.29,0.64,0,0.13,0.1,0.15,"#d79b93","armL"),box(0.29,0.64,0,0.13,0.1,0.15,"#d79b93","armR"),box(0,0.99,-0.15,0.43,0.09,0.03,"#f0ece3")],
    effects: [fx(0.25,1.05,1.05,0.055,0.055,1,"#fff6cc"), ...Array.from({length: 6},(_,i): AvatarBox => fx(0.25 + (i%2?0.12:-0.12), 1.05 + (i%3-1)*0.1, 0.62+i*0.16, 0.1,0.07,0.16,"#e1b25c"))], pivot: [0.25,1.05,0.6],
    right: [[0,0],[0.6,-2.5,0.25],[1.25,-2.5,0.25],[1.55,-1.55,0],[2.2,-1.55,0],[3,0]], left: [[0,0],[0.6,-0.3],[1.55,-0.4],[3,0]], body: [[0,0],[0.6,0,-0.1],[1.55,0,0.2],[2.2,0,0.2],[3,0]], leg: [[0,0],[1.55,-0.35],[2.2,-0.35],[3,0]], position: [[0,0,0,0],[1.25,0,0,0],[1.55,0,0,0.08],[2.2,0,0,0.08],[3,0,0,0]], visibility: [[0,HIDDEN],[1.25,HIDDEN],[1.55,1],[2.15,1.2],[2.4,HIDDEN],[3,HIDDEN]],
  },
  "character-anime-krillin": {
    details: [box(-0.1,1.35,0.17,0.025,0.025,0.02,"#7b5546"),box(0,1.35,0.17,0.025,0.025,0.02,"#7b5546"),box(0.1,1.35,0.17,0.025,0.025,0.02,"#7b5546"),box(0,0.8,0.14,0.14,0.14,0.02,"#f4efe6")],
    effects: [fx(0.28,1.53,0.25,0.72,0.035,0.15,"#f9df5f"),fx(0.28,1.53,0.25,0.15,0.035,0.72,"#fff5a4"),fx(0.28,1.53,0.25,0.52,0.035,0.52,"#f5ca43")], pivot: [0.28,1.53,0.25],
    right: [[0,0],[0.6,-3.05,0],[1.35,-3.05,0],[1.65,-1.4,0.2],[2.2,-1.4,0.2],[3,0]], left: [[0,0],[0.6,-0.5],[1.65,0.3],[3,0]], body: [[0,0],[1.35,0,-0.25],[1.65,0.1,0.3],[2.2,0.1,0.3],[3,0]], leg: [[0,0],[0.6,-0.3],[1.65,-0.6],[2.2,-0.6],[3,0]], position: [[0,0,0,0],[1.35,0,0,0],[1.65,0,0,0.18],[2.2,0,0,0.18],[3,0,0,0]], visibility: [[0,HIDDEN],[0.6,HIDDEN],[1,1],[2.1,1],[2.4,HIDDEN],[3,HIDDEN]], effectPosition: [[0,0.28,1.53,0.25],[1.35,0.28,1.53,0.25],[2.2,0.28,1.1,1.2],[3,0.28,1.53,0.25]], spin: true,
  },
  "character-anime-trunks": {
    details: [box(0,0.9,0.13,0.36,0.04,0.025,"#dce4e7"),box(0.12,0.95,-0.16,0.1,0.42,0.04,"#6a493c"),box(0.29,0.53,0.12,0.11,0.05,0.03,"#d7bb75","armR"),box(0.29,0.54,0.48,0.04,0.07,0.68,"#d7e1ec","armR")],
    effects: [fx(-0.2,0.95,0.8,0.12,0.12,0.1,"#ffcd67"),fx(0.2,0.95,0.8,0.12,0.12,0.1,"#ffcd67"),fx(0,0.95,0.95,0.3,0.28,0.3,"#ffe8a4"),fx(0,0.95,1.15,0.12,0.12,0.55,"#f7a75c")], pivot: [0,0.95,0.8],
    right: [[0,0],[0.45,-1.8,0.6],[0.8,-0.6,-0.6],[1.15,-2.1,0.2],[1.5,-1.6,0.1],[2.2,-1.6,0.1],[3,0]], left: [[0,0],[0.45,-0.6,-0.6],[0.8,-1.8,0.6],[1.15,-2.1,-0.2],[1.5,-1.6,-0.1],[2.2,-1.6,-0.1],[3,0]], body: [[0,0],[0.45,0,0.25],[0.8,0,-0.25],[1.5,0.1,0],[2.2,0.1,0],[3,0]], leg: [[0,0],[0.45,-0.2],[1.5,-0.45],[2.2,-0.45],[3,0]], position: [[0,0,0,0],[1.15,0,0,0],[1.5,0,-0.05,0.12],[2.2,0,-0.05,0.12],[3,0,0,0]], visibility: flicker,
  },
  "character-anime-bulma": {
    details: [box(0,0.73,0.14,0.14,0.12,0.025,"#f0e9d8"),box(0,1.34,0,0.38,0.08,0.35,"#e9ded2"),box(0.12,1.34,0.18,0.09,0.04,0.02,"#d46864")],
    effects: [fx(0,0.25,0.9,0.65,0.22,0.4,"#d9a84b"),fx(0,0.42,0.85,0.3,0.15,0.25,"#d4edf1"),fx(-0.22,0.11,0.72,0.14,0.14,0.14,"#31343d"),fx(0.22,0.11,0.72,0.14,0.14,0.14,"#31343d"),fx(-0.22,0.11,1.05,0.14,0.14,0.14,"#31343d"),fx(0.22,0.11,1.05,0.14,0.14,0.14,"#31343d")], pivot: [0,0.3,0.9],
    right: [[0,0],[0.55,-2.4,0.3],[1.15,-2.4,0.3],[1.4,-1.0,-0.2],[2,-1.0,-0.2],[3,0]], left: [[0,0],[0.55,0.3],[1.4,-0.5],[3,0]], body: [[0,0],[1.15,0,-0.2],[1.4,0,0.25],[2,0,0.25],[3,0]], leg: [[0,0],[0.55,-0.2],[1.4,-0.45],[2,-0.45],[3,0]], position: [[0,0,0,0],[1.15,0,0,0],[1.4,0,0,0.1],[2,0,0.1,-0.1],[3,0,0,0]], visibility: [[0,HIDDEN],[1.3,HIDDEN],[1.55,0.5],[1.9,1],[2.2,1],[2.5,HIDDEN],[3,HIDDEN]],
  },
  "character-anime-frieza": {
    details: [box(0,1.37,0,0.3,0.07,0.29,"#aa85bf"),box(0,0.78,0.13,0.24,0.18,0.025,"#ad83b9"),box(-0.07,1.22,0.17,0.06,0.035,0.02,"#ca5b65"),box(0.07,1.22,0.17,0.06,0.035,0.02,"#ca5b65"),box(0,0.28,-0.23,0.08,0.08,0.27,"#eee8e9")],
    effects: [fx(0.29,0.95,0.65,0.08,0.08,0.12,"#fff0ed"),fx(0.29,0.95,1.08,0.045,0.045,1,"#ee7089"),fx(0.29,0.95,1.15,0.018,0.018,1,"#fff7f2")], pivot: [0.29,0.95,0.65],
    right: [[0,0],[0.7,-1.4,0.1],[1.3,-1.4,0.1],[1.5,-1.6,0.1],[2.2,-1.6,0.1],[3,0]], left: [[0,0],[0.7,0.2],[2.2,0.2],[3,0]], body: [[0,0],[0.7,0,-0.2],[2.2,0,-0.2],[3,0]], leg: [[0,0],[0.7,-0.1],[2.2,-0.1],[3,0]], position: [[0,0,0,0],[0.7,0,0.12,0],[2.2,0,0.12,0],[3,0,0,0]], visibility: [[0,HIDDEN],[1.15,HIDDEN],[1.5,1],[1.7,HIDDEN],[2,1.2],[2.35,HIDDEN],[3,HIDDEN]],
  },
  "character-anime-android-18": {
    details: [box(0,0.7,0.14,0.3,0.23,0.02,"#30343a"),box(0,0.63,0.16,0.38,0.05,0.02,"#c9a272"),box(-0.29,0.67,0.08,0.13,0.04,0.02,"#d4e3e5","armL"),box(0.29,0.67,0.08,0.13,0.04,0.02,"#d4e3e5","armR")],
    effects: [fx(-0.25,0.85,0.7,0.18,0.17,0.18,"#ffe596"),fx(0.2,1,0.88,0.14,0.14,0.14,"#ffd071"),fx(-0.12,0.75,1.07,0.12,0.12,0.12,"#fff1bc"),fx(0.25,0.9,1.22,0.1,0.1,0.1,"#ffd071")], pivot: [0,0.9,0.7],
    right: [[0,0],[0.55,-1.6,0.2],[0.95,-0.7,-0.2],[1.35,-1.6,0.2],[1.75,-0.7,-0.2],[2.1,-1.6,0.2],[3,0]], left: [[0,0],[0.55,-0.7,-0.2],[0.95,-1.6,0.2],[1.35,-0.7,-0.2],[1.75,-1.6,0.2],[2.1,-0.7,-0.2],[3,0]], body: [[0,0],[0.55,0,-0.2],[0.95,0,0.2],[1.35,0,-0.2],[1.75,0,0.2],[2.1,0,-0.2],[3,0]], leg: [[0,0],[0.55,-0.3],[2.1,-0.3],[3,0]], position: [[0,0,0,0],[0.55,0,0.1,0],[2.1,0,0.1,0],[3,0,0,0]], visibility: [[0,HIDDEN],[0.5,HIDDEN],[0.8,1],[1.1,0.6],[1.4,1.2],[1.7,0.6],[2,1.2],[2.3,HIDDEN],[3,HIDDEN]],
  },
  "character-anime-cell": {
    details: [box(-0.2,0.77,-0.17,0.12,0.42,0.05,"#22352d"),box(0.2,0.77,-0.17,0.12,0.42,0.05,"#22352d"),box(-0.14,1.4,-0.02,0.08,0.13,0.08,"#314b36"),box(0.14,1.4,-0.02,0.08,0.13,0.08,"#314b36"),box(-0.12,0.75,0.14,0.03,0.05,0.02,"#2f5536"),box(0.12,0.68,0.14,0.03,0.05,0.02,"#2f5536")],
    effects: [fx(0,0.95,0.7,0.36,0.34,0.28,"#d1f8ff"),fx(0,0.95,1.15,0.38,0.32,1,"#75c6eb"),fx(0,0.95,1.2,0.18,0.16,1.1,"#f3feff"),fx(-0.27,1.02,0.8,0.12,0.12,0.12,"#b0ecff"),fx(0.27,0.87,0.8,0.12,0.12,0.12,"#b0ecff")], pivot: [0,0.95,0.7],
    right: [[0,0],[0.6,-1.25,-0.55],[1.25,-1.25,-0.55],[1.55,-1.6,0.1],[2.2,-1.6,0.1],[3,0]], left: [[0,0],[0.6,-1.25,-0.55],[1.25,-1.25,-0.55],[1.55,-1.6,-0.1],[2.2,-1.6,-0.1],[3,0]], body: [[0,0],[0.6,0,-0.35],[1.55,0.2,0],[2.2,0.2,0],[3,0]], leg: [[0,0],[0.6,-0.45],[1.55,-0.65],[2.2,-0.65],[3,0]], position: [[0,0,0,0],[0.6,0,-0.1,0],[1.25,0,-0.1,0],[1.55,0,-0.08,0.15],[2.2,0,-0.08,0.15],[3,0,0,0]], visibility: [[0,HIDDEN],[0.75,HIDDEN],[1.15,0.45],[1.55,1],[2.15,1.45],[2.45,HIDDEN],[3,HIDDEN]],
  },
};

/** Each selection has its own silhouette, pose and effect; all effects reset outside Dance. */
export function dragonBallMove(id: string, hero: Hero): Hero {
  const move = MOVES[id];
  if (!move) return hero;
  const tracks = () => {
    const result: THREE.KeyframeTrack[] = [turn("armR", move.right), turn("armL", move.left), turn("body", move.body), turn("legL", move.leg), position("body", move.position), scale(move.visibility)];
    if (move.effectPosition) result.push(position("fx1", move.effectPosition));
    if (move.spin) result.push(turn("fx1", [[0,0,0],[1,0,0],[1.5,0,Math.PI],[2,0,Math.PI * 2],[3,0,Math.PI * 2]]));
    return result;
  };
  return { ...hero, extras: [...hero.extras, ...move.details], fx: { fx1: { pivot: move.pivot, boxes: move.effects } }, dance: tracks };
}
