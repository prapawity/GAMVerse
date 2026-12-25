import * as THREE from "three";
import type { AvatarBone, AvatarBox, HeroMove } from "./heroAvatars";

const HIDDEN = 0.0001;
type Turn = readonly [seconds: number, pitchRad: number, yawRad?: number];
type Shift = readonly [seconds: number, xM: number, yM: number, zM: number];
type Design = { effects: AvatarBox[]; right: readonly Turn[]; left: readonly Turn[]; leg: readonly Turn[];
  body: readonly Turn[]; position: readonly Shift[]; visibility: readonly (readonly [number, number])[] };
const box = (x: number, y: number, z: number, w: number, h: number, d: number, color: string, bone: AvatarBone = "body"): AvatarBox => [x, y, z, w, h, d, color, bone];
const fx = (x: number, y: number, z: number, w: number, h: number, d: number, color: string) => box(x, y, z, w, h, d, color, "fx1");
const turn = (bone: AvatarBone, keys: readonly Turn[]) => new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, keys.map(k => k[0]),
  keys.flatMap(([, x, y = 0]) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, 0, "YXZ")).toArray()));
const move = (keys: readonly Shift[]) => new THREE.VectorKeyframeTrack("body.position", keys.map(k => k[0]), keys.flatMap(([, x, y, z]) => [x, y, z]));
const grow = (keys: readonly (readonly [number, number])[]) => new THREE.VectorKeyframeTrack("fx1.scale", keys.map(k => k[0]), keys.flatMap(([, value]) => [value, value, value]));

const SORCERERS: Record<string, Design> = {
  "character-anime-yuji": {
    effects: [fx(0.29, 0.84, 0.7, 0.22, 0.22, 0.2, "#29222e"), fx(0.29, 0.93, 0.7, 0.4, 0.045, 0.07, "#db3a43"), fx(0.29, 0.73, 0.7, 0.045, 0.42, 0.07, "#db3a43"), fx(0.45, 0.73, 0.72, 0.08, 0.14, 0.06, "#f16b64")],
    right: [[0, 0], [0.6, 0.65, 0.2], [1.2, 0.65, 0.2], [1.45, -1.6], [2.1, -1.6], [3, 0]], left: [[0, 0], [0.6, -0.9], [1.45, 0.35], [3, 0]], leg: [[0, 0], [0.6, -0.35], [1.45, -0.75], [2.1, -0.75], [3, 0]], body: [[0, 0], [1.2, 0, -0.4], [1.45, 0.2, 0.4], [2.1, 0.2, 0.4], [3, 0]], position: [[0, 0, 0, 0], [1.2, 0, -0.05, -0.05], [1.45, 0, -0.05, 0.3], [2.1, 0, -0.05, 0.3], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [1.2, HIDDEN], [1.5, 1.3], [1.85, 1], [2.2, HIDDEN], [3, HIDDEN]],
  },
  "character-anime-sukuna": {
    effects: [fx(-0.2, 0.68, 0.7, 0.56, 0.045, 0.04, "#e35c57"), fx(0, 0.9, 0.72, 0.8, 0.045, 0.04, "#f6a29a"), fx(0.2, 1.12, 0.7, 0.56, 0.045, 0.04, "#e35c57"), fx(0, 0.78, 0.74, 0.08, 0.36, 0.04, "#812e39")],
    right: [[0, 0], [0.6, -1.2, 0.5], [1.25, -1.2, 0.5], [1.5, -1.4, -0.5], [2.15, -1.4, -0.5], [3, 0]], left: [[0, 0], [0.6, 0.2, -0.25], [1.5, -0.5], [3, 0]], leg: [[0, 0], [0.6, -0.2], [2.15, -0.2], [3, 0]], body: [[0, 0], [1.25, 0, -0.3], [1.5, 0, 0.4], [2.15, 0, 0.4], [3, 0]], position: [[0, 0, 0, 0], [1.25, 0, 0, 0], [1.5, 0, 0, 0.12], [2.15, 0, 0, 0.12], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [1.25, HIDDEN], [1.5, 1], [2, 1.4], [2.3, HIDDEN], [3, HIDDEN]],
  },
  "character-anime-megumi": {
    effects: [fx(-0.25, 0.1, 0.72, 0.28, 0.21, 0.38, "#333640"), fx(-0.25, 0.22, 0.95, 0.21, 0.2, 0.2, "#333640"), fx(-0.32, 0.4, 0.95, 0.06, 0.12, 0.06, "#333640"), fx(0.25, 0.1, 0.72, 0.28, 0.21, 0.38, "#e7e7df"), fx(0.25, 0.22, 0.95, 0.21, 0.2, 0.2, "#e7e7df"), fx(0.32, 0.4, 0.95, 0.06, 0.12, 0.06, "#e7e7df")],
    right: [[0, 0], [0.6, -1.35, -0.5], [1.45, -1.35, -0.5], [2.1, -0.8], [3, 0]], left: [[0, 0], [0.6, -1.35, 0.5], [1.45, -1.35, 0.5], [2.1, -0.8], [3, 0]], leg: [[0, 0], [0.6, -0.35], [2.1, -0.35], [3, 0]], body: [[0, 0], [0.6, 0.15, -0.2], [1.45, 0.15, 0.2], [3, 0]], position: [[0, 0, 0, 0], [0.6, 0, -0.08, 0], [2.1, 0, -0.08, 0], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [0.8, HIDDEN], [1.2, 0.7], [1.6, 1.2], [2.2, 1], [2.5, HIDDEN], [3, HIDDEN]],
  },
  "character-anime-nobara": {
    effects: [fx(-0.25, 0.7, 0.72, 0.05, 0.32, 0.05, "#c0c8cc"), fx(0, 0.88, 0.75, 0.05, 0.32, 0.05, "#c0c8cc"), fx(0.25, 0.7, 0.72, 0.05, 0.32, 0.05, "#c0c8cc"), fx(0, 0.65, 0.73, 0.45, 0.045, 0.05, "#e86565"), fx(0, 0.85, 0.73, 0.045, 0.4, 0.05, "#e86565")],
    right: [[0, 0], [0.6, -2.7], [1.15, -2.7], [1.45, -0.45], [2.1, -0.45], [3, 0]], left: [[0, 0], [0.6, -1.3, 0.3], [1.45, -0.8], [3, 0]], leg: [[0, 0], [0.6, -0.3], [1.45, -0.6], [2.1, -0.6], [3, 0]], body: [[0, 0], [1.15, 0, -0.25], [1.45, 0.3, 0.35], [2.1, 0.3, 0.35], [3, 0]], position: [[0, 0, 0, 0], [1.15, 0, 0, 0], [1.45, 0, -0.06, 0.12], [2.1, 0, -0.06, 0.12], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [1.15, HIDDEN], [1.5, 1], [2, 1.3], [2.3, HIDDEN], [3, HIDDEN]],
  },
  "character-anime-yuta": {
    effects: [fx(0, 0.82, 0.7, 0.24, 0.24, 0.2, "#93e0de"), fx(0, 0.87, 1, 0.17, 0.13, 0.72, "#7bd1d8"), fx(0, 0.9, 1.05, 0.08, 0.07, 0.8, "#f1ffff"), fx(-0.2, 0.9, 0.7, 0.1, 0.08, 0.1, "#d3fbf1"), fx(0.2, 0.9, 0.7, 0.1, 0.08, 0.1, "#d3fbf1")],
    right: [[0, 0], [0.6, -1.1, -0.25], [1.35, -1.1, -0.25], [1.55, -1.6], [2.2, -1.6], [3, 0]], left: [[0, 0], [0.6, -1.1, 0.25], [1.35, -1.1, 0.25], [1.55, -1.6], [2.2, -1.6], [3, 0]], leg: [[0, 0], [0.6, -0.3], [2.2, -0.3], [3, 0]], body: [[0, 0], [0.6, 0, -0.2], [1.55, 0.15, 0.2], [2.2, 0.15, 0.2], [3, 0]], position: [[0, 0, 0, 0], [0.6, 0, -0.04, 0], [1.35, 0, -0.04, 0], [1.55, 0, -0.04, 0.15], [2.2, 0, -0.04, 0.15], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [0.9, HIDDEN], [1.3, 0.7], [1.55, 1], [2.2, 1.3], [2.45, HIDDEN], [3, HIDDEN]],
  },
  "character-anime-maki": {
    effects: [fx(-0.32, 0.58, 0.7, 0.14, 0.2, 0.04, "#b4e8c5"), fx(-0.14, 0.77, 0.7, 0.14, 0.2, 0.04, "#dcfbe8"), fx(0.04, 0.96, 0.7, 0.14, 0.2, 0.04, "#b4e8c5"), fx(0.22, 1.15, 0.7, 0.14, 0.2, 0.04, "#dcfbe8"), fx(0.36, 1.32, 0.7, 0.1, 0.16, 0.04, "#b4e8c5")],
    right: [[0, 0], [0.55, -2.8, 0.4], [1.2, -2.8, 0.4], [1.45, -0.5, -0.4], [2.15, -0.5, -0.4], [3, 0]], left: [[0, 0], [0.55, -0.6], [1.45, 0.4], [3, 0]], leg: [[0, 0], [1.2, -0.3], [1.45, -0.8], [2.15, -0.8], [3, 0]], body: [[0, 0], [1.2, 0, -0.4], [1.45, 0.25, 0.5], [2.15, 0.25, 0.5], [3, 0]], position: [[0, 0, 0, 0], [1.2, 0, -0.05, 0], [1.45, 0, -0.08, 0.3], [2.15, 0, -0.08, 0.3], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [1.2, HIDDEN], [1.5, 1], [2, 1.3], [2.3, HIDDEN], [3, HIDDEN]],
  },
  "character-anime-nanami": {
    effects: [fx(-0.3, 0.72, 0.7, 0.6, 0.055, 0.05, "#f5db93"), fx(0.2, 1.02, 0.7, 0.6, 0.055, 0.05, "#f5db93"), fx(0, 0.86, 0.7, 0.06, 0.28, 0.05, "#fff7d3"), fx(0, 0.95, 0.72, 0.14, 0.07, 0.05, "#fff7d3")],
    right: [[0, 0], [0.75, -2.55, 0.2], [1.25, -2.55, 0.2], [1.55, -0.3, -0.25], [2.2, -0.3, -0.25], [3, 0]], left: [[0, 0], [0.75, -0.5], [1.55, 0.25], [3, 0]], leg: [[0, 0], [0.75, -0.2], [1.55, -0.5], [2.2, -0.5], [3, 0]], body: [[0, 0], [1.25, 0, -0.25], [1.55, 0.25, 0.35], [2.2, 0.25, 0.35], [3, 0]], position: [[0, 0, 0, 0], [1.25, 0, 0, 0], [1.55, 0, -0.03, 0.15], [2.2, 0, -0.03, 0.15], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [1.3, HIDDEN], [1.6, 1], [2.05, 1.2], [2.35, HIDDEN], [3, HIDDEN]],
  },
  "character-anime-toji": {
    effects: [fx(-0.34, 0.56, 0.72, 0.14, 0.18, 0.04, "#dce8d8"), fx(-0.16, 0.76, 0.72, 0.14, 0.18, 0.04, "#a6c4aa"), fx(0.02, 0.96, 0.72, 0.14, 0.18, 0.04, "#dce8d8"), fx(0.2, 1.16, 0.72, 0.14, 0.18, 0.04, "#a6c4aa")],
    right: [[0, 0], [0.5, -2.1, 0.5], [1.1, -2.1, 0.5], [1.3, -0.5, -0.5], [2, -0.5, -0.5], [3, 0]], left: [[0, 0], [0.5, 0.4], [1.3, -0.8], [3, 0]], leg: [[0, 0], [0.5, -0.6], [1.1, -0.6], [1.3, -1], [2, -1], [3, 0]], body: [[0, 0], [1.1, 0.25, -0.5], [1.3, 0.45, 0.5], [2, 0.45, 0.5], [3, 0]], position: [[0, 0, 0, 0], [0.5, 0, -0.12, 0], [1.1, 0, -0.12, 0], [1.3, 0, -0.08, 0.4], [2, 0, -0.08, 0.4], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [1.1, HIDDEN], [1.3, 1.2], [1.9, 1], [2.2, HIDDEN], [3, HIDDEN]],
  },
  "character-anime-mahito": {
    effects: [fx(0.25, 0.65, 0.72, 0.22, 0.32, 0.22, "#c3bdcc"), fx(0.4, 0.82, 0.8, 0.15, 0.25, 0.2, "#a59fac"), fx(0.13, 0.92, 0.72, 0.1, 0.23, 0.1, "#ddd4de"), fx(0.3, 1.02, 0.72, 0.1, 0.25, 0.1, "#ddd4de"), fx(0.46, 1, 0.8, 0.1, 0.2, 0.1, "#ddd4de")],
    right: [[0, 0], [0.65, 0.5], [1.25, 0.5], [1.5, -1.55], [2.2, -1.55], [3, 0]], left: [[0, 0], [0.65, -1.1], [1.5, 0.4], [3, 0]], leg: [[0, 0], [0.65, -0.35], [1.5, -0.7], [2.2, -0.7], [3, 0]], body: [[0, 0], [1.25, 0, -0.4], [1.5, 0.25, 0.35], [2.2, 0.25, 0.35], [3, 0]], position: [[0, 0, 0, 0], [1.25, 0, -0.05, 0], [1.5, 0, -0.05, 0.24], [2.2, 0, -0.05, 0.24], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [0.8, HIDDEN], [1.2, 0.7], [1.5, 1.3], [2.1, 1], [2.4, HIDDEN], [3, HIDDEN]],
  },
};

/** Character-specific equipment and attacks; effects remain attached to the animation rig. */
export function sorcererMove(id: string): HeroMove | undefined {
  const design = SORCERERS[id];
  if (!design) return undefined;
  return { fx: { fx1: { pivot: [0, 0.9, 0.7], boxes: design.effects } }, dance: () => [
    turn("armR", design.right), turn("armL", design.left), turn("legL", design.leg), turn("body", design.body), move(design.position), grow(design.visibility),
  ] };
}
