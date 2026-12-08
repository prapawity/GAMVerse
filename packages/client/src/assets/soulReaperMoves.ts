import * as THREE from "three";
import type { AvatarBone, AvatarBox, Hero } from "./heroAvatars";

const HIDDEN = 0.0001;
type Turn = readonly [seconds: number, pitchRad: number, yawRad?: number];
type Translation = readonly [seconds: number, xM: number, yM: number, zM: number];
type Design = { details: AvatarBox[]; effects: AvatarBox[]; right: readonly Turn[]; left: readonly Turn[]; leg: readonly Turn[];
  body: readonly Turn[]; position: readonly Translation[]; visibility: readonly (readonly [number, number])[] };
const box = (x: number, y: number, z: number, w: number, h: number, d: number, color: string, bone: AvatarBone = "body"): AvatarBox => [x, y, z, w, h, d, color, bone];
const fx = (x: number, y: number, z: number, w: number, h: number, d: number, color: string) => box(x, y, z, w, h, d, color, "fx1");
const sword = (blade: string, guard: string, width = 0.04): AvatarBox[] => [box(0.29, 0.53, 0.06, 0.05, 0.08, 0.16, "#3a3030", "armR"), box(0.29, 0.53, 0.14, 0.12, 0.07, 0.025, guard, "armR"), box(0.29, 0.54, 0.49, width, 0.07, 0.68, blade, "armR")];
const uniform = (): AvatarBox[] => [box(0, 0.64, 0, 0.43, 0.06, 0.25, "#e9e9df"), box(0, 0.66, 0.13, 0.06, 0.33, 0.02, "#e9e9df")];
const rotate = (bone: AvatarBone, keys: readonly Turn[]) => new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, keys.map(k => k[0]),
  keys.flatMap(([, pitch, yaw = 0]) => new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, "YXZ")).toArray()));
const translate = (keys: readonly Translation[]) => new THREE.VectorKeyframeTrack("body.position", keys.map(k => k[0]), keys.flatMap(([, x, y, z]) => [x, y, z]));
const grow = (keys: readonly (readonly [number, number])[]) => new THREE.VectorKeyframeTrack("fx1.scale", keys.map(k => k[0]), keys.flatMap(([, value]) => [value, value, value]));
const SHINIGAMI: Record<string, Design> = {
  "character-anime-rukia": {
    details: [...uniform(), ...sword("#f1fbff", "#e4eef0"), box(-0.11, 1.31, 0.16, 0.1, 0.12, 0.05, "#242633")],
    effects: [fx(-0.28, 0.35, 0.7, 0.1, 0.38, 0.08, "#b6eaff"), fx(-0.14, 0.35, 0.7, 0.1, 0.62, 0.08, "#e6faff"), fx(0, 0.35, 0.7, 0.11, 0.78, 0.08, "#b6eaff"), fx(0.14, 0.35, 0.7, 0.1, 0.62, 0.08, "#e6faff"), fx(0.28, 0.35, 0.7, 0.1, 0.38, 0.08, "#b6eaff")],
    right: [[0, 0], [0.6, -2.4, 0.2], [1.2, -2.4, 0.2], [1.45, -0.7, -0.25], [2.15, -0.7, -0.25], [3, 0]], left: [[0, 0], [0.6, -0.5], [1.45, 0.3], [3, 0]], leg: [[0, 0], [0.6, -0.2], [1.45, -0.5], [2.15, -0.5], [3, 0]], body: [[0, 0], [1.2, 0, -0.2], [1.45, 0.1, 0.3], [2.15, 0.1, 0.3], [3, 0]], position: [[0, 0, 0, 0], [1.2, 0, 0, 0], [1.45, 0, -0.04, 0.16], [2.15, 0, -0.04, 0.16], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [1.15, HIDDEN], [1.5, 1], [2, 1.3], [2.35, HIDDEN], [3, HIDDEN]],
  },
  "character-anime-byakuya": {
    details: [...uniform(), ...sword("#e8e9e4", "#aaa89f"), box(0, 1.01, 0, 0.35, 0.12, 0.29, "#f1f1ea"), box(0.15, 0.72, 0.14, 0.09, 0.28, 0.03, "#f1f1ea"), box(0.12, 1.36, -0.05, 0.07, 0.08, 0.2, "#e2e3df")],
    effects: [fx(-0.35, 0.58, 0.6, 0.1, 0.11, 0.05, "#f1a8c3"), fx(-0.18, 0.9, 0.7, 0.12, 0.1, 0.05, "#ffe1eb"), fx(0.04, 1.17, 0.7, 0.11, 0.1, 0.05, "#f1a8c3"), fx(0.25, 0.78, 0.75, 0.1, 0.12, 0.05, "#ffe1eb"), fx(0.4, 1.1, 0.7, 0.1, 0.1, 0.05, "#f1a8c3"), fx(0, 0.55, 0.8, 0.11, 0.1, 0.05, "#ffe1eb")],
    right: [[0, 0], [0.65, -2.4], [1.2, -2.4], [1.5, -1.1, 0.25], [2.2, -1.1, 0.25], [3, 0]], left: [[0, 0], [0.65, 0.25], [1.5, -0.5], [3, 0]], leg: [[0, 0], [3, 0]], body: [[0, 0], [1.2, 0, -0.12], [1.5, 0, 0.18], [3, 0]], position: [[0, 0, 0, 0], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [0.9, HIDDEN], [1.3, 0.7], [1.65, 1.3], [2.2, 1], [2.5, HIDDEN], [3, HIDDEN]],
  },
  "character-anime-renji": {
    details: [...uniform(), ...sword("#c2c6c1", "#73594b", 0.07), box(0, 1.3, 0, 0.37, 0.055, 0.35, "#e6e7e0"), box(0, 1.43, -0.12, 0.14, 0.16, 0.12, "#a83b3e")],
    effects: [fx(0, 0.82, 0.68, 0.16, 0.08, 0.16, "#bcc5c5"), fx(0.12, 0.94, 0.82, 0.16, 0.08, 0.16, "#e1e5dd"), fx(0.24, 1.06, 0.96, 0.16, 0.08, 0.16, "#bcc5c5"), fx(0.36, 1.18, 1.1, 0.16, 0.08, 0.16, "#e1e5dd"), fx(0.48, 1.3, 1.24, 0.16, 0.08, 0.16, "#bcc5c5")],
    right: [[0, 0], [0.55, -2.5, 0.35], [1.15, -2.5, 0.35], [1.4, -0.5, -0.5], [2.15, -0.5, -0.5], [3, 0]], left: [[0, 0], [0.55, -0.5], [1.4, 0.4], [3, 0]], leg: [[0, 0], [0.55, -0.3], [1.4, -0.65], [2.15, -0.65], [3, 0]], body: [[0, 0], [1.15, 0, -0.4], [1.4, 0.2, 0.4], [2.15, 0.2, 0.4], [3, 0]], position: [[0, 0, 0, 0], [1.15, 0, -0.05, 0], [1.4, 0, -0.05, 0.25], [2.15, 0, -0.05, 0.25], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [1.15, HIDDEN], [1.4, 1], [2, 1.3], [2.35, HIDDEN], [3, HIDDEN]],
  },
  "character-anime-toshiro": {
    details: [...uniform(), ...sword("#b2ddeb", "#80b6c7"), box(0, 0.64, -0.15, 0.45, 0.45, 0.04, "#e9eae4"), box(0, 1.4, 0.03, 0.1, 0.15, 0.1, "#f2f6f2")],
    effects: [fx(-0.25, 0.45, 0.68, 0.13, 0.48, 0.12, "#a3dff3"), fx(-0.08, 0.55, 0.75, 0.15, 0.65, 0.12, "#d8f6ff"), fx(0.1, 0.5, 0.82, 0.16, 0.75, 0.12, "#94d4eb"), fx(0.28, 0.55, 0.9, 0.14, 0.58, 0.12, "#d8f6ff"), fx(0.4, 0.72, 1, 0.17, 0.18, 0.18, "#a3dff3")],
    right: [[0, 0], [0.6, -2.7, 0.25], [1.2, -2.7, 0.25], [1.45, -0.8, -0.3], [2.15, -0.8, -0.3], [3, 0]], left: [[0, 0], [0.6, -0.6], [1.45, 0.2], [3, 0]], leg: [[0, 0], [0.6, -0.25], [1.45, -0.55], [2.15, -0.55], [3, 0]], body: [[0, 0], [1.2, 0, -0.25], [1.45, 0.15, 0.3], [2.15, 0.15, 0.3], [3, 0]], position: [[0, 0, 0, 0], [1.2, 0, 0, 0], [1.45, 0, -0.04, 0.17], [2.15, 0, -0.04, 0.17], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [1.15, HIDDEN], [1.5, 1], [2.1, 1.3], [2.4, HIDDEN], [3, HIDDEN]],
  },
  "character-anime-kenpachi": {
    details: [...uniform(), ...sword("#b3b6ae", "#665b4d", 0.1), box(0, 0.64, -0.15, 0.45, 0.46, 0.04, "#e9e9e0"), box(-0.07, 1.22, 0.17, 0.1, 0.08, 0.025, "#29272a"), box(0, 1.25, 0.16, 0.34, 0.025, 0.02, "#29272a")],
    effects: [fx(-0.3, 0.5, 0.72, 0.15, 0.25, 0.06, "#e1c35f"), fx(-0.12, 0.73, 0.72, 0.16, 0.26, 0.06, "#fff0a1"), fx(0.06, 0.96, 0.72, 0.16, 0.26, 0.06, "#e1c35f"), fx(0.24, 1.19, 0.72, 0.16, 0.26, 0.06, "#fff0a1")],
    right: [[0, 0], [0.55, -3, 0.35], [1.15, -3, 0.35], [1.4, -0.3, -0.4], [2.15, -0.3, -0.4], [3, 0]], left: [[0, 0], [0.55, -1.5], [1.4, 0.45], [3, 0]], leg: [[0, 0], [0.55, -0.4], [1.4, -0.85], [2.15, -0.85], [3, 0]], body: [[0, 0], [1.15, -0.2, -0.3], [1.4, 0.5, 0.45], [2.15, 0.5, 0.45], [3, 0]], position: [[0, 0, 0, 0], [0.55, 0, 0.25, 0], [1.15, 0, 0.25, 0], [1.4, 0, -0.1, 0.25], [2.15, 0, -0.1, 0.25], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [1.15, HIDDEN], [1.4, 1.1], [2, 1.5], [2.35, HIDDEN], [3, HIDDEN]],
  },
  "character-anime-uryu": {
    details: [box(0, 0.65, 0.13, 0.42, 0.05, 0.02, "#6287ae"), box(-0.07, 1.22, 0.17, 0.09, 0.07, 0.02, "#8fa5ba"), box(0.07, 1.22, 0.17, 0.09, 0.07, 0.02, "#8fa5ba"), box(0, 1.25, 0.18, 0.05, 0.015, 0.02, "#70869c"), box(-0.29, 0.7, 0.1, 0.04, 0.38, 0.04, "#9dd9f0", "armL")],
    effects: [fx(-0.3, 0.55, 0.7, 0.08, 0.55, 0.05, "#9adcf9"), fx(0.3, 0.55, 0.7, 0.08, 0.55, 0.05, "#9adcf9"), fx(0, 1.08, 0.7, 0.58, 0.06, 0.05, "#c5f2ff"), fx(0, 0.55, 0.7, 0.58, 0.06, 0.05, "#c5f2ff"), fx(0, 0.85, 0.95, 0.05, 0.05, 0.6, "#f1ffff")],
    right: [[0, 0], [0.6, -1.25, -0.5], [1.4, -1.25, -0.5], [1.65, -1.6], [2.15, -1.6], [3, 0]], left: [[0, 0], [0.6, -1.4, 0.35], [2.15, -1.4, 0.35], [3, 0]], leg: [[0, 0], [0.6, -0.3], [2.15, -0.3], [3, 0]], body: [[0, 0], [0.6, 0, -0.3], [1.65, 0, 0.15], [3, 0]], position: [[0, 0, 0, 0], [0.6, 0, -0.04, 0], [2.15, 0, -0.04, 0], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [0.6, HIDDEN], [1, 0.8], [1.65, 1.2], [2.15, 1], [2.4, HIDDEN], [3, HIDDEN]],
  },
  "character-anime-orihime": {
    details: [box(0, 0.65, 0.13, 0.43, 0.05, 0.02, "#8ca1bb"), box(-0.17, 1.3, 0.03, 0.04, 0.12, 0.05, "#b8d6db"), box(0.17, 1.3, 0.03, 0.04, 0.12, 0.05, "#b8d6db"), box(0, 0.95, 0.13, 0.1, 0.06, 0.02, "#e7b7a1")],
    effects: [fx(-0.35, 0.45, 0.73, 0.12, 0.12, 0.04, "#ffc86c"), fx(-0.23, 0.7, 0.73, 0.12, 0.12, 0.04, "#ffe7ae"), fx(-0.1, 0.95, 0.73, 0.12, 0.12, 0.04, "#ffc86c"), fx(0.1, 0.95, 0.73, 0.12, 0.12, 0.04, "#ffc86c"), fx(0.23, 0.7, 0.73, 0.12, 0.12, 0.04, "#ffe7ae"), fx(0.35, 0.45, 0.73, 0.12, 0.12, 0.04, "#ffc86c"), fx(0, 0.45, 0.73, 0.7, 0.07, 0.04, "#ffe7ae")],
    right: [[0, 0], [0.65, -1.2, -0.2], [2.15, -1.2, -0.2], [3, 0]], left: [[0, 0], [0.65, -1.2, 0.2], [2.15, -1.2, 0.2], [3, 0]], leg: [[0, 0], [3, 0]], body: [[0, 0], [0.65, 0, -0.1], [2.15, 0, 0.1], [3, 0]], position: [[0, 0, 0, 0], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [0.65, HIDDEN], [1.15, 0.8], [1.65, 1.3], [2.15, 1], [2.5, HIDDEN], [3, HIDDEN]],
  },
  "character-anime-aizen": {
    details: [...uniform(), ...sword("#cbd6d6", "#b6a778"), box(0, 0.64, -0.15, 0.45, 0.45, 0.04, "#edeee8"), box(0, 1, 0, 0.34, 0.08, 0.27, "#e4e4dd"), box(-0.12, 1.34, 0.16, 0.12, 0.1, 0.05, "#664c3c")],
    effects: [fx(-0.3, 0.68, 0.7, 0.12, 0.25, 0.05, "#91dfc1"), fx(-0.15, 0.95, 0.7, 0.12, 0.25, 0.05, "#d9fff1"), fx(0, 1.15, 0.7, 0.14, 0.2, 0.05, "#91dfc1"), fx(0.15, 0.95, 0.7, 0.12, 0.25, 0.05, "#d9fff1"), fx(0.3, 0.68, 0.7, 0.12, 0.25, 0.05, "#91dfc1")],
    right: [[0, 0], [0.8, -2.7], [1.55, -2.7], [2.15, -1.3], [3, 0]], left: [[0, 0], [0.8, 0.2], [2.15, 0.2], [3, 0]], leg: [[0, 0], [3, 0]], body: [[0, 0], [0.8, 0, -0.1], [2.15, 0, 0.1], [3, 0]], position: [[0, 0, 0, 0], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [0.8, HIDDEN], [1.2, 0.8], [1.8, 1.4], [2.2, 1], [2.5, HIDDEN], [3, HIDDEN]],
  },
  "character-anime-yoruichi": {
    details: [box(0, 0.66, 0.13, 0.43, 0.06, 0.02, "#eee9da"), box(-0.18, 0.98, -0.06, 0.06, 0.28, 0.15, "#503663"), box(0.18, 0.98, -0.06, 0.06, 0.28, 0.15, "#503663"), box(-0.29, 0.58, 0, 0.11, 0.11, 0.12, "#e9d4a6", "armL"), box(0.29, 0.58, 0, 0.11, 0.11, 0.12, "#e9d4a6", "armR")],
    effects: [fx(-0.35, 0.58, 0.7, 0.07, 0.45, 0.05, "#ffe68e"), fx(-0.15, 0.78, 0.72, 0.07, 0.4, 0.05, "#fff9d6"), fx(0.15, 0.65, 0.7, 0.07, 0.48, 0.05, "#ffe68e"), fx(0.35, 0.84, 0.72, 0.07, 0.4, 0.05, "#fff9d6")],
    right: [[0, 0], [0.6, 0.5], [1.2, 0.5], [1.4, -1.65], [1.8, 0.4], [2.1, -1.65], [3, 0]], left: [[0, 0], [0.6, -1.2], [1.4, 0.4], [1.8, -1.65], [2.1, 0.4], [3, 0]], leg: [[0, 0], [0.6, -0.4], [1.4, -0.8], [2.1, -0.8], [3, 0]], body: [[0, 0], [1.2, 0.15, -0.35], [1.4, 0.35, 0.35], [1.8, 0.2, -0.35], [2.1, 0.35, 0.35], [3, 0]], position: [[0, 0, 0, 0], [0.6, 0, -0.08, 0], [1.2, 0, -0.08, 0], [1.4, 0, -0.04, 0.25], [2.1, 0, -0.04, 0.25], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [0.8, HIDDEN], [1.2, 0.8], [1.5, 1.3], [2.1, 1], [2.4, HIDDEN], [3, HIDDEN]],
  },
};

/** Replaces inherited motion with the character's own weapon, silhouette and technique. */
export function soulReaperMove(id: string, hero: Hero): Hero {
  const design = SHINIGAMI[id];
  if (!design) return hero;
  return { ...hero, extras: design.details, fx: { fx1: { pivot: [0, 0.9, 0.7], boxes: design.effects } }, dance: () => [
    rotate("armR", design.right), rotate("armL", design.left), rotate("legL", design.leg), rotate("body", design.body),
    translate(design.position), grow(design.visibility),
  ] };
}
