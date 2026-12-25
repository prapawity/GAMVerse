import * as THREE from "three";
import type { AvatarBone, AvatarBox, HeroMove } from "./heroAvatars";

const HIDDEN = 0.0001;
type RotationKey = readonly [timeS: number, pitchRad: number, yawRad?: number];
type PositionKey = readonly [timeS: number, xM: number, yM: number, zM: number];
type MoveDesign = { effects: AvatarBox[]; right: readonly RotationKey[]; left: readonly RotationKey[];
  leg: readonly RotationKey[]; body: readonly RotationKey[]; position: readonly PositionKey[]; scale: readonly (readonly [number, number])[]; bodyScale?: readonly (readonly [number, number])[] };
const part = (x: number, y: number, z: number, w: number, h: number, d: number, color: string, bone: AvatarBone = "body"): AvatarBox => [x, y, z, w, h, d, color, bone];
const effect = (x: number, y: number, z: number, w: number, h: number, d: number, color: string): AvatarBox => part(x, y, z, w, h, d, color, "fx1");
const rotate = (bone: AvatarBone, keys: readonly RotationKey[]) => new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, keys.map(k => k[0]),
  keys.flatMap(([, pitch, yaw = 0]) => new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, "YXZ")).toArray()));
const position = (keys: readonly PositionKey[]) => new THREE.VectorKeyframeTrack("body.position", keys.map(k => k[0]), keys.flatMap(([, x, y, z]) => [x, y, z]));
const scale = (bone: "fx1" | "body", keys: readonly (readonly [number, number])[]) => new THREE.VectorKeyframeTrack(`${bone}.scale`, keys.map(k => k[0]), keys.flatMap(([, s]) => [s, s, s]));

const DESIGNS: Record<string, MoveDesign> = {
  "character-anime-nami": {
    effects: [effect(-0.22, 1.08, 0.7, 0.24, 0.15, 0.1, "#dfeefa"), effect(0, 1.18, 0.7, 0.3, 0.16, 0.1, "#f4fbff"), effect(0.22, 1.08, 0.7, 0.24, 0.15, 0.1, "#dfeefa"), effect(0, 0.7, 0.7, 0.07, 0.38, 0.06, "#ffdf56"), effect(0.1, 0.72, 0.7, 0.17, 0.07, 0.06, "#ffdf56")],
    right: [[0, 0], [0.6, -2.6], [1.6, -2.6], [2, -1.6], [2.5, -1.6], [3, 0]], left: [[0, 0], [0.6, -0.5], [2, -0.5], [3, 0]], leg: [[0, 0], [1.6, 0], [2, -0.3], [2.5, -0.3], [3, 0]], body: [[0, 0], [0.6, 0, -0.2], [2, 0, 0.2], [3, 0]], position: [[0, 0, 0, 0], [2, 0, 0, 0], [3, 0, 0, 0]], scale: [[0, HIDDEN], [0.7, HIDDEN], [1.1, 0.8], [1.6, 1], [2, 1.4], [2.5, HIDDEN], [3, HIDDEN]],
  },
  "character-anime-sanji": {
    effects: [effect(0.18, 0.23, 0.5, 0.18, 0.24, 0.1, "#ef5130"), effect(0.3, 0.35, 0.55, 0.18, 0.24, 0.1, "#ff9d35"), effect(0.42, 0.47, 0.6, 0.16, 0.2, 0.1, "#ffdf77"), effect(0.28, 0.6, 0.6, 0.12, 0.16, 0.1, "#f06a32")],
    right: [[0, 0], [0.6, 0.4], [1.3, 0.4], [1.6, -0.4], [2.2, -0.4], [3, 0]], left: [[0, 0], [0.6, -0.8], [1.6, 0.4], [3, 0]], leg: [[0, 0], [0.6, 0.4], [1.3, 0.4], [1.6, -2.2], [2.2, -2.2], [3, 0]], body: [[0, 0], [1.3, 0, -0.35], [1.6, -0.25, 0.45], [2.2, -0.25, 0.45], [3, 0]], position: [[0, 0, 0, 0], [0.6, 0, 0.15, 0], [1.3, 0, 0.15, 0], [1.6, 0, 0.12, 0.2], [2.2, 0, 0.12, 0.2], [3, 0, 0, 0]], scale: [[0, HIDDEN], [1.1, HIDDEN], [1.6, 1.2], [2.1, 1], [2.4, HIDDEN], [3, HIDDEN]],
  },
  "character-anime-robin": {
    effects: [effect(-0.4, 0.72, 0.65, 0.1, 0.45, 0.1, "#efc6a7"), effect(0.4, 0.72, 0.65, 0.1, 0.45, 0.1, "#efc6a7"), effect(-0.4, 1.15, 0.65, 0.2, 0.1, 0.1, "#f6d4b7"), effect(0.4, 1.15, 0.65, 0.2, 0.1, 0.1, "#f6d4b7"), effect(0, 0.85, 0.68, 0.22, 0.22, 0.06, "#b77ac3")],
    right: [[0, 0], [0.7, -1.4, -0.7], [2.1, -1.4, -0.7], [3, 0]], left: [[0, 0], [0.7, -1.4, 0.7], [2.1, -1.4, 0.7], [3, 0]], leg: [[0, 0], [3, 0]], body: [[0, 0], [0.7, 0, -0.12], [2.1, 0, 0.12], [3, 0]], position: [[0, 0, 0, 0], [3, 0, 0, 0]], scale: [[0, HIDDEN], [0.6, HIDDEN], [1.1, 0.7], [1.6, 1.2], [2.1, 1], [2.5, HIDDEN], [3, HIDDEN]],
  },
  "character-anime-usopp": {
    effects: [effect(0, 0.86, 0.75, 0.18, 0.18, 0.2, "#ffcf5e"), effect(-0.16, 0.76, 0.75, 0.18, 0.12, 0.12, "#ed663b"), effect(0.16, 0.76, 0.75, 0.18, 0.12, 0.12, "#ed663b"), effect(0, 1.05, 0.75, 0.1, 0.17, 0.1, "#f5813e")],
    right: [[0, 0], [0.5, -1.3, -0.25], [1.35, -1.3, -0.25], [1.6, -1.7], [2.2, -1.7], [3, 0]], left: [[0, 0], [0.5, -1.4, 0.3], [1.35, -1.4, 0.3], [1.6, -0.4], [3, 0]], leg: [[0, 0], [0.5, -0.35], [2.2, -0.35], [3, 0]], body: [[0, 0], [0.5, 0, -0.3], [1.6, 0, 0.2], [3, 0]], position: [[0, 0, 0, 0], [1.35, 0, 0, 0], [1.6, 0, -0.04, 0.12], [2.2, 0, -0.04, 0.12], [3, 0, 0, 0]], scale: [[0, HIDDEN], [1.35, HIDDEN], [1.65, 1], [2, 1.4], [2.3, HIDDEN], [3, HIDDEN]],
  },
  "character-anime-chopper": {
    bodyScale: [[0, 1], [0.55, 1], [0.95, 1.4], [2.2, 1.4], [3, 1]],
    effects: [effect(-0.32, 0.02, 0.6, 0.15, 0.24, 0.15, "#ad907b"), effect(0.32, 0.02, 0.6, 0.15, 0.24, 0.15, "#ad907b"), effect(0, 0.03, 0.85, 0.22, 0.14, 0.12, "#e3c4a0"), effect(0, 0.08, 0.55, 0.65, 0.05, 0.06, "#f3e0bd")],
    right: [[0, 0], [0.6, 0.5], [0.95, -2.8], [1.3, -2.8], [1.55, -0.3], [2.2, -0.3], [3, 0]], left: [[0, 0], [0.6, 0.5], [0.95, -2.8], [1.3, -2.8], [1.55, -0.3], [2.2, -0.3], [3, 0]], leg: [[0, 0], [0.6, -0.5], [0.95, 0.3], [1.55, -0.6], [2.2, -0.6], [3, 0]], body: [[0, 0], [0.6, 0.2], [0.95, -0.2], [1.55, 0.35], [2.2, 0.35], [3, 0]], position: [[0, 0, 0, 0], [0.6, 0, -0.1, 0], [0.95, 0, 0.55, 0], [1.3, 0, 0.55, 0], [1.55, 0, -0.12, 0.1], [2.2, 0, -0.12, 0.1], [3, 0, 0, 0]], scale: [[0, HIDDEN], [1.4, HIDDEN], [1.55, 1], [2, 1.5], [2.3, HIDDEN], [3, HIDDEN]],
  },
  "character-anime-franky": {
    effects: [effect(0.29, 0.82, 0.72, 0.24, 0.22, 0.2, "#bdced1"), effect(0.29, 0.86, 1, 0.15, 0.14, 0.55, "#fff1a6"), effect(0.29, 0.9, 1.05, 0.08, 0.06, 0.65, "#ff954b"), effect(-0.05, 0.9, 0.75, 0.12, 0.08, 0.1, "#ffb657")],
    right: [[0, 0], [0.6, 0.7], [1.2, 0.7], [1.4, -1.6], [2.1, -1.6], [3, 0]], left: [[0, 0], [0.6, -0.7], [1.4, 0.4], [2.1, 0.4], [3, 0]], leg: [[0, 0], [0.6, -0.35], [2.1, -0.35], [3, 0]], body: [[0, 0], [1.2, 0, -0.3], [1.4, 0, 0.35], [2.1, 0, 0.35], [3, 0]], position: [[0, 0, 0, 0], [1.2, 0, -0.04, -0.08], [1.4, 0, -0.04, 0.2], [2.1, 0, -0.04, 0.2], [3, 0, 0, 0]], scale: [[0, HIDDEN], [1.2, HIDDEN], [1.4, 1], [2, 1.2], [2.4, HIDDEN], [3, HIDDEN]],
  },
  "character-anime-brook": {
    effects: [effect(-0.28, 0.65, 0.7, 0.12, 0.26, 0.04, "#c4f4f1"), effect(-0.12, 0.85, 0.7, 0.12, 0.25, 0.04, "#edfdf9"), effect(0.05, 1.02, 0.7, 0.12, 0.24, 0.04, "#c4f4f1"), effect(0.22, 1.15, 0.7, 0.12, 0.22, 0.04, "#edfdf9")],
    right: [[0, 0], [0.65, -0.8, 0.35], [1.4, -0.8, 0.35], [1.6, -1.65, -0.3], [2.2, -1.65, -0.3], [3, 0]], left: [[0, 0], [0.65, 0.3, -0.3], [1.6, -0.6, 0.3], [3, 0]], leg: [[0, 0], [1.4, 0], [1.6, -0.55], [2.2, -0.55], [3, 0]], body: [[0, 0], [1.4, 0, -0.25], [1.6, 0, 0.4], [2.2, 0, 0.4], [3, 0]], position: [[0, 0, 0, 0], [1.4, 0, 0, 0], [1.6, 0, 0, 0.28], [2.2, 0, 0, 0.28], [3, 0, 0, 0]], scale: [[0, HIDDEN], [1.4, HIDDEN], [1.6, 1], [2, 1.3], [2.35, HIDDEN], [3, HIDDEN]],
  },
  "character-anime-jinbe": {
    effects: [effect(0, 0.68, 0.75, 0.25, 0.25, 0.18, "#86d5ee"), effect(-0.25, 0.76, 0.75, 0.17, 0.08, 0.1, "#c6f4ff"), effect(0.25, 0.76, 0.75, 0.17, 0.08, 0.1, "#c6f4ff"), effect(0, 1, 0.75, 0.2, 0.09, 0.1, "#c6f4ff")],
    right: [[0, 0], [0.6, 0.6, 0.2], [1.3, 0.6, 0.2], [1.55, -1.6], [2.2, -1.6], [3, 0]], left: [[0, 0], [0.6, -1.2, -0.3], [1.55, 0.3], [2.2, 0.3], [3, 0]], leg: [[0, 0], [0.6, -0.4], [1.55, -0.7], [2.2, -0.7], [3, 0]], body: [[0, 0], [1.3, 0, -0.3], [1.55, 0, 0.4], [2.2, 0, 0.4], [3, 0]], position: [[0, 0, 0, 0], [0.6, 0, -0.08, 0], [1.3, 0, -0.08, 0], [1.55, 0, -0.08, 0.22], [2.2, 0, -0.08, 0.22], [3, 0, 0, 0]], scale: [[0, HIDDEN], [1.3, HIDDEN], [1.55, 1], [2, 1.5], [2.35, HIDDEN], [3, HIDDEN]],
  },
};

/** Adds character-specific accessories and replaces inherited motion and effects. */
export function strawHatMove(id: string): HeroMove | undefined {
  const design = DESIGNS[id];
  if (!design) return undefined;
  return { fx: { fx1: { pivot: [0, 0.9, 0.7], boxes: design.effects } }, dance: () => [
    rotate("armR", design.right), rotate("armL", design.left), rotate(id === "character-anime-sanji" ? "legR" : "legL", design.leg),
    rotate("body", design.body), position(design.position), scale("fx1", design.scale),
    ...(design.bodyScale ? [scale("body", design.bodyScale)] : []),
  ] };
}
