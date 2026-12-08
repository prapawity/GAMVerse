import * as THREE from "three";
import type { AvatarBone, AvatarBox, Hero } from "./heroAvatars";

const HIDDEN = 0.0001;
type Rotation = readonly [seconds: number, pitchRad: number, yawRad?: number];
type Translation = readonly [seconds: number, xM: number, yM: number, zM: number];
type NinjaDesign = { details: AvatarBox[]; effects: AvatarBox[]; right: readonly Rotation[]; left: readonly Rotation[];
  leg: readonly Rotation[]; legBone?: "legL" | "legR"; body: readonly Rotation[]; position: readonly Translation[];
  visibility: readonly (readonly [number, number])[]; bodyScale?: readonly (readonly [number, number])[] };
const part = (x: number, y: number, z: number, w: number, h: number, d: number, color: string, bone: AvatarBone = "body"): AvatarBox => [x, y, z, w, h, d, color, bone];
const effect = (x: number, y: number, z: number, w: number, h: number, d: number, color: string) => part(x, y, z, w, h, d, color, "fx1");
const headband = (cloth: string): AvatarBox[] => [part(0, 1.3, 0, 0.36, 0.05, 0.34, cloth), part(0, 1.3, 0.18, 0.15, 0.05, 0.02, "#d4d9d9")];
const rotate = (bone: AvatarBone, keys: readonly Rotation[]) => new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, keys.map(k => k[0]),
  keys.flatMap(([, x, y = 0]) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, 0, "YXZ")).toArray()));
const translate = (keys: readonly Translation[]) => new THREE.VectorKeyframeTrack("body.position", keys.map(k => k[0]), keys.flatMap(([, x, y, z]) => [x, y, z]));
const grow = (bone: "body" | "fx1", keys: readonly (readonly [number, number])[]) => new THREE.VectorKeyframeTrack(`${bone}.scale`, keys.map(k => k[0]), keys.flatMap(([, value]) => [value, value, value]));
const light = "#9ceaff", spark = "#f0fcff", dark = "#252533";
const NINJAS: Record<string, NinjaDesign> = {
  "character-anime-sasuke": {
    details: [part(0, 0.63, 0, 0.44, 0.08, 0.27, "#9f7bb8"), part(0.14, 0.55, 0.14, 0.11, 0.17, 0.03, "#9f7bb8"), part(0, 0.7, 0.13, 0.04, 0.3, 0.02, "#67718c"), part(-0.12, 1.32, 0.16, 0.12, 0.12, 0.06, dark)],
    effects: [effect(0.29, 0.86, 0.65, 0.2, 0.2, 0.2, light), effect(0.29, 0.94, 0.65, 0.38, 0.04, 0.08, spark), effect(0.29, 0.78, 0.65, 0.05, 0.35, 0.08, spark), effect(0.43, 0.72, 0.65, 0.08, 0.14, 0.08, "#4b91f5"), effect(0.15, 1.05, 0.65, 0.08, 0.14, 0.08, "#4b91f5")],
    right: [[0, 0], [0.55, -0.9, -0.3], [1.2, -0.9, -0.3], [1.45, -1.7, 0], [2.15, -1.7, 0], [3, 0]], left: [[0, 0], [0.55, -1.1, 0.45], [1.2, -1.1, 0.45], [1.45, 0.4], [3, 0]], leg: [[0, 0], [0.55, -0.35], [1.45, -0.8], [2.15, -0.8], [3, 0]], body: [[0, 0], [0.55, 0.2, -0.35], [1.45, 0.35, 0.3], [2.15, 0.35, 0.3], [3, 0]], position: [[0, 0, 0, 0], [0.55, 0, -0.08, 0], [1.2, 0, -0.08, 0], [1.45, 0, -0.08, 0.35], [2.15, 0, -0.08, 0.35], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [0.5, HIDDEN], [0.8, 0.7], [1.3, 1], [1.5, 1.3], [2.2, HIDDEN], [3, HIDDEN]],
  },
  "character-anime-kakashi": {
    details: [...headband("#33415d"), part(0, 1.09, 0.17, 0.34, 0.11, 0.025, "#293a48"), part(-0.07, 1.22, 0.172, 0.07, 0.06, 0.02, "#445064"), part(0, 0.72, 0.13, 0.34, 0.27, 0.02, "#758b73"), part(0, 0.83, 0.145, 0.29, 0.035, 0.02, "#435a4b")],
    effects: [effect(0.29, 0.86, 0.65, 0.18, 0.18, 0.18, "#6ec4ff"), effect(0.29, 0.75, 0.65, 0.05, 0.4, 0.05, spark), effect(0.29, 0.94, 0.65, 0.43, 0.05, 0.05, spark), effect(0.08, 1.04, 0.65, 0.12, 0.12, 0.05, light), effect(0.5, 0.78, 0.65, 0.12, 0.12, 0.05, light)],
    right: [[0, 0], [0.6, -1.2, -0.45], [1.1, -1.2, -0.45], [1.35, -1.7, -0.15], [2.1, -1.7, -0.15], [3, 0]], left: [[0, 0], [0.6, -1.1, 0.5], [1.1, -1.1, 0.5], [1.35, 0.6], [3, 0]], leg: [[0, 0], [0.6, -0.5], [1.35, -0.9], [2.1, -0.9], [3, 0]], body: [[0, 0], [0.6, 0.3, -0.25], [1.35, 0.45, 0.2], [2.1, 0.45, 0.2], [3, 0]], position: [[0, 0, 0, 0], [0.6, 0, -0.1, 0], [1.1, 0, -0.1, 0], [1.35, 0, -0.08, 0.4], [2.1, 0, -0.08, 0.4], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [0.65, HIDDEN], [1, 1], [1.35, 1.4], [2.1, 0.8], [2.4, HIDDEN], [3, HIDDEN]],
  },
  "character-anime-sakura": {
    details: [part(0, 0.64, 0.13, 0.43, 0.05, 0.02, "#e8ded7"), part(-0.29, 0.58, 0, 0.12, 0.1, 0.12, "#3b3a42", "armL"), part(0.29, 0.58, 0, 0.12, 0.1, 0.12, "#3b3a42", "armR"), part(0, 1.35, 0.17, 0.34, 0.035, 0.02, "#a33a49")],
    effects: [effect(-0.35, 0.02, 0.5, 0.14, 0.2, 0.14, "#b19581"), effect(0.35, 0.02, 0.5, 0.14, 0.2, 0.14, "#b19581"), effect(0, 0.02, 0.85, 0.18, 0.14, 0.14, "#eac6b1"), effect(0, 0.04, 0.55, 0.7, 0.04, 0.06, "#f3adbf")],
    right: [[0, 0], [0.6, -2.8], [1.2, -2.8], [1.45, -0.4], [2.2, -0.4], [3, 0]], left: [[0, 0], [0.6, 0.3], [1.2, 0.3], [1.45, -0.7], [3, 0]], leg: [[0, 0], [0.6, -0.4], [1.2, -0.4], [1.45, -0.7], [2.2, -0.7], [3, 0]], body: [[0, 0], [1.2, -0.15], [1.45, 0.6], [2.2, 0.6], [3, 0]], position: [[0, 0, 0, 0], [0.6, 0, 0.3, 0], [1.2, 0, 0.3, 0], [1.45, 0, -0.15, 0.12], [2.2, 0, -0.15, 0.12], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [1.3, HIDDEN], [1.5, 1], [2.1, 1.5], [2.4, HIDDEN], [3, HIDDEN]],
  },
  "character-anime-hinata": {
    details: [part(0, 0.66, 0.13, 0.08, 0.36, 0.02, "#d0bcbc"), part(0, 1.01, 0, 0.31, 0.08, 0.26, "#e4d0c2"), part(-0.07, 1.22, 0.17, 0.05, 0.05, 0.02, "#e5e2f0"), part(0.07, 1.22, 0.17, 0.05, 0.05, 0.02, "#e5e2f0")],
    effects: [effect(-0.3, 0.82, 0.62, 0.2, 0.22, 0.2, "#77bff9"), effect(0.3, 0.82, 0.62, 0.2, 0.22, 0.2, "#77bff9"), effect(-0.3, 0.97, 0.62, 0.13, 0.11, 0.1, "#e2faff"), effect(0.3, 0.97, 0.62, 0.13, 0.11, 0.1, "#e2faff")],
    right: [[0, 0], [0.55, -1.2, 0.45], [1.3, -1.2, 0.45], [1.55, -1.7, -0.2], [2.15, -1.7, -0.2], [3, 0]], left: [[0, 0], [0.55, -1.2, -0.45], [1.3, -1.2, -0.45], [1.55, -1.7, 0.2], [2.15, -1.7, 0.2], [3, 0]], leg: [[0, 0], [0.55, -0.4], [1.55, -0.65], [2.15, -0.65], [3, 0]], body: [[0, 0], [0.55, 0, -0.2], [1.55, 0.2, 0.2], [2.15, 0.2, 0.2], [3, 0]], position: [[0, 0, 0, 0], [0.55, 0, -0.08, 0], [1.3, 0, -0.08, 0], [1.55, 0, -0.05, 0.2], [2.15, 0, -0.05, 0.2], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [0.6, HIDDEN], [1, 0.8], [1.55, 1.3], [2.15, 1], [2.4, HIDDEN], [3, HIDDEN]],
  },
  "character-anime-itachi": {
    details: [...headband("#292932"), part(0, 0.64, -0.15, 0.45, 0.46, 0.04, "#23232b"), part(0, 0.77, 0.13, 0.15, 0.12, 0.025, "#b53b41"), part(-0.07, 1.22, 0.172, 0.05, 0.05, 0.02, "#bc4348"), part(0.07, 1.22, 0.172, 0.05, 0.05, 0.02, "#bc4348")],
    effects: [effect(-0.3, 0.55, 0.7, 0.16, 0.28, 0.08, "#292632"), effect(-0.1, 0.7, 0.7, 0.18, 0.32, 0.08, "#161621"), effect(0.12, 0.64, 0.7, 0.2, 0.35, 0.08, "#292632"), effect(0.3, 0.58, 0.7, 0.15, 0.28, 0.08, "#161621"), effect(0, 0.88, 0.73, 0.08, 0.1, 0.05, "#9c3948")],
    right: [[0, 0], [0.7, -1.4, -0.4], [1.5, -1.4, -0.4], [2.1, -1.4, -0.4], [3, 0]], left: [[0, 0], [0.7, -1.4, 0.4], [1.5, -1.4, 0.4], [2.1, -1.4, 0.4], [3, 0]], leg: [[0, 0], [3, 0]], body: [[0, 0], [1, 0, -0.15], [2.1, 0, 0.15], [3, 0]], position: [[0, 0, 0, 0], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [0.9, HIDDEN], [1.3, 0.7], [1.8, 1.3], [2.2, 1], [2.5, HIDDEN], [3, HIDDEN]],
  },
  "character-anime-gaara": {
    details: [part(0, 0.73, -0.21, 0.29, 0.47, 0.19, "#c8aa7a"), part(0, 1.14, -0.21, 0.16, 0.09, 0.14, "#9b7855"), part(0, 0.65, 0.13, 0.43, 0.07, 0.02, "#5b3334"), part(-0.1, 1.32, 0.17, 0.06, 0.06, 0.02, "#aa4147")],
    effects: [effect(-0.27, 0.35, 0.7, 0.18, 0.55, 0.12, "#caa66c"), effect(0.27, 0.35, 0.7, 0.18, 0.55, 0.12, "#caa66c"), effect(0, 0.3, 0.7, 0.38, 0.14, 0.12, "#e4c58c"), effect(0, 0.87, 0.7, 0.4, 0.12, 0.12, "#e4c58c"), effect(0, 0.52, 0.72, 0.25, 0.3, 0.1, "#b58f5d")],
    right: [[0, 0], [0.7, -1.3, -0.4], [1.4, -1.3, -0.4], [1.7, -1.5, 0.1], [2.2, -1.5, 0.1], [3, 0]], left: [[0, 0], [0.7, -1.3, 0.4], [1.4, -1.3, 0.4], [1.7, -1.5, -0.1], [2.2, -1.5, -0.1], [3, 0]], leg: [[0, 0], [0.7, -0.2], [2.2, -0.2], [3, 0]], body: [[0, 0], [0.7, 0, -0.1], [1.7, 0, 0.15], [3, 0]], position: [[0, 0, 0, 0], [0.7, 0, -0.03, 0], [2.2, 0, -0.03, 0], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [0.7, HIDDEN], [1.2, 0.65], [1.7, 1.2], [2.2, 1], [2.5, HIDDEN], [3, HIDDEN]],
  },
  "character-anime-minato": {
    details: [...headband("#33415d"), part(0, 0.65, -0.15, 0.45, 0.45, 0.04, "#f0eee6"), part(0, 0.66, 0.13, 0.42, 0.07, 0.02, "#df593d"), part(0.29, 0.55, 0.12, 0.035, 0.06, 0.22, "#5c5361", "armR"), part(0.29, 0.55, 0.24, 0.12, 0.04, 0.04, "#5c5361", "armR")],
    effects: [effect(0.29, 0.85, 0.65, 0.2, 0.2, 0.2, "#83dfff"), effect(0.29, 0.91, 0.65, 0.33, 0.04, 0.04, "#e5fbff"), effect(0.29, 0.91, 0.65, 0.04, 0.04, 0.33, "#e5fbff"), effect(-0.2, 0.45, 0.65, 0.07, 0.45, 0.06, "#ffe67c"), effect(0.2, 0.45, 0.65, 0.07, 0.45, 0.06, "#ffe67c")],
    right: [[0, 0], [0.5, -1.2], [1.2, -1.2], [1.45, -1.8], [2.15, -1.8], [3, 0]], left: [[0, 0], [0.5, 0.4], [1.45, -0.4], [3, 0]], leg: [[0, 0], [1.2, 0], [1.45, -0.75], [2.15, -0.75], [3, 0]], body: [[0, 0], [1.2, 0, -0.2], [1.45, 0.25, 0.25], [2.15, 0.25, 0.25], [3, 0]], position: [[0, 0, 0, 0], [1.2, 0, 0, 0], [1.44, 0, 0, 0], [1.45, 0, -0.05, 0.32], [2.15, 0, -0.05, 0.32], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [0.9, HIDDEN], [1.2, 0.8], [1.45, 1.3], [2, 1], [2.3, HIDDEN], [3, HIDDEN]],
    bodyScale: [[0, 1], [1.18, 1], [1.3, HIDDEN], [1.5, HIDDEN], [1.65, 1], [3, 1]],
  },
  "character-anime-jiraiya": {
    details: [part(0, 1.3, 0, 0.37, 0.06, 0.35, "#e3e4dd"), part(0, 1.3, 0.18, 0.16, 0.06, 0.02, "#c5b697"), part(-0.09, 1.1, 0.17, 0.025, 0.12, 0.02, "#bb4840"), part(0.09, 1.1, 0.17, 0.025, 0.12, 0.02, "#bb4840"), part(0, 0.64, 0.13, 0.4, 0.07, 0.02, "#52674a")],
    effects: [effect(0.29, 0.74, 0.7, 0.34, 0.34, 0.34, "#73d5fa"), effect(0.29, 0.8, 0.7, 0.22, 0.22, 0.22, "#d5f9ff"), effect(0.29, 0.88, 0.7, 0.54, 0.04, 0.05, "#f4ffff"), effect(0.29, 0.88, 0.7, 0.05, 0.04, 0.54, "#f4ffff")],
    right: [[0, 0], [0.7, -1.2], [1.2, -1.2], [1.5, -1.65], [2.2, -1.65], [3, 0]], left: [[0, 0], [0.7, -1.4, 0.35], [1.2, -1.4, 0.35], [1.5, 0.3], [3, 0]], leg: [[0, 0], [0.7, -0.35], [1.5, -0.65], [2.2, -0.65], [3, 0]], body: [[0, 0], [0.7, 0, -0.2], [1.5, 0.2, 0.2], [2.2, 0.2, 0.2], [3, 0]], position: [[0, 0, 0, 0], [0.7, 0, -0.08, 0], [1.2, 0, -0.08, 0], [1.5, 0, -0.05, 0.25], [2.2, 0, -0.05, 0.25], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [0.6, HIDDEN], [1, 0.65], [1.5, 1.3], [2.2, 1], [2.45, HIDDEN], [3, HIDDEN]],
  },
  "character-anime-rock-lee": {
    details: [...headband("#3c6041"), part(-0.29, 0.55, 0, 0.13, 0.16, 0.14, "#e6dfcf", "armL"), part(0.29, 0.55, 0, 0.13, 0.16, 0.14, "#e6dfcf", "armR"), part(-0.09, 0.08, 0, 0.15, 0.24, 0.17, "#e1953d", "legL"), part(0.09, 0.08, 0, 0.15, 0.24, 0.17, "#e1953d", "legR")],
    effects: [effect(-0.3, 0.62, 0.7, 0.18, 0.1, 0.06, "#d5f4c2"), effect(-0.1, 0.82, 0.7, 0.18, 0.1, 0.06, "#91d984"), effect(0.1, 1.02, 0.7, 0.18, 0.1, 0.06, "#d5f4c2"), effect(0.3, 1.22, 0.7, 0.18, 0.1, 0.06, "#91d984")],
    right: [[0, 0], [0.5, -0.8], [1.1, -0.8], [1.45, 0.5], [2.1, 0.5], [3, 0]], left: [[0, 0], [0.5, -0.8], [1.1, -0.8], [1.45, -1.4], [2.1, -1.4], [3, 0]], legBone: "legR", leg: [[0, 0], [0.5, 0.4], [1.1, 0.4], [1.45, -2.1], [2.1, -2.1], [3, 0]], body: [[0, 0], [1.1, 0, -0.35], [1.45, -0.3, 0.5], [2.1, -0.3, 0.5], [3, 0]], position: [[0, 0, 0, 0], [0.5, 0, -0.08, 0], [1.1, 0, -0.08, 0], [1.45, 0, 0.18, 0.2], [2.1, 0, 0.18, 0.2], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [1.1, HIDDEN], [1.45, 1.1], [2, 1.3], [2.3, HIDDEN], [3, HIDDEN]],
  },
};

/** Character-specific equipment, elemental effects, and three-second move choreography. */
export function ninjaMove(id: string, hero: Hero): Hero {
  const design = NINJAS[id];
  if (!design) return hero;
  return { ...hero, extras: design.details, fx: { fx1: { pivot: [0, 0.9, 0.7], boxes: design.effects } }, dance: () => [
    rotate("armR", design.right), rotate("armL", design.left), rotate(design.legBone ?? "legL", design.leg), rotate("body", design.body),
    translate(design.position), grow("fx1", design.visibility), ...(design.bodyScale ? [grow("body", design.bodyScale)] : []),
  ] };
}
