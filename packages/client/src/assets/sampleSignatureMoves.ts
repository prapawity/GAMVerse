import * as THREE from "three";
import type { AvatarBox, Hero } from "./heroAvatars";

const HIDDEN_SCALE = 0.0001;
const rotate = (bone: string, values: readonly (readonly [number, number, number])[]) => new THREE.QuaternionKeyframeTrack(
  `${bone}.quaternion`, values.map(key => key[0]), values.flatMap(([, pitch, yaw]) => new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, "YXZ")).toArray()));
const effectScale = (keys: readonly (readonly [number, number])[]) => new THREE.VectorKeyframeTrack(
  "fx1.scale", keys.map(key => key[0]), keys.flatMap(([, value]) => [value, value, value]));
const effectPosition = (keys: readonly (readonly [number, number, number, number])[]) => new THREE.VectorKeyframeTrack(
  "fx1.position", keys.map(key => key[0]), keys.flatMap(([, x, y, z]) => [x, y, z]));
const box = (x: number, y: number, z: number, w: number, h: number, d: number, color: string): AvatarBox => [x, y, z, w, h, d, color, "fx1"];

export function signatureMove(id: string, hero: Hero): Hero {
  if (id === "character-anime-goku") return { ...hero, fx: { fx1: { pivot: [0, 0.95, 0.65], boxes: [
    box(0, 0.86, 0.65, 0.2, 0.2, 0.2, "#a9f1ff"), box(0, 0.9, 1, 0.17, 0.12, 0.75, "#53bbff"), box(0, 0.93, 1.05, 0.08, 0.06, 0.8, "#ffffff"),
  ] } }, dance: () => [
    rotate("armL", [[0, 0, 0], [0.6, -1.1, -0.45], [1.3, -1.1, -0.45], [1.6, -1.55, 0], [2.4, -1.55, 0], [3, 0, 0]]),
    rotate("armR", [[0, 0, 0], [0.6, -1.1, -0.45], [1.3, -1.1, -0.45], [1.6, -1.55, 0], [2.4, -1.55, 0], [3, 0, 0]]),
    effectScale([[0, HIDDEN_SCALE], [1.1, HIDDEN_SCALE], [1.4, 0.35], [1.65, 1], [2.35, 1.2], [2.65, HIDDEN_SCALE], [3, HIDDEN_SCALE]]),
  ] };
  if (id === "character-anime-tanjiro") return { ...hero, fx: { fx1: { pivot: [0, 0.9, 0.8], boxes: [
    box(-0.3, 0.65, 0.8, 0.18, 0.13, 0.06, "#5caaf0"), box(-0.15, 0.8, 0.8, 0.18, 0.13, 0.06, "#9cddff"),
    box(0, 0.95, 0.8, 0.18, 0.13, 0.06, "#e8fbff"), box(0.15, 1.1, 0.8, 0.18, 0.13, 0.06, "#9cddff"), box(0.3, 1.25, 0.8, 0.18, 0.13, 0.06, "#5caaf0"),
  ] } }, dance: () => [
    rotate("armR", [[0, 0, 0], [0.55, -2.8, 0.35], [1.05, -2.8, 0.35], [1.35, -0.4, -0.4], [2.3, -0.4, -0.4], [3, 0, 0]]),
    rotate("armL", [[0, 0, 0], [0.55, -1.4, -0.2], [1.35, -0.5, 0.2], [2.3, -0.5, 0.2], [3, 0, 0]]),
    rotate("body", [[0, 0, 0], [1.05, 0, -0.35], [1.35, 0, 0.45], [2.3, 0, 0.45], [3, 0, 0]]),
    effectScale([[0, HIDDEN_SCALE], [1.1, HIDDEN_SCALE], [1.4, 1], [2.1, 1.4], [2.45, HIDDEN_SCALE], [3, HIDDEN_SCALE]]),
  ] };
  if (id === "character-anime-saitama") return { ...hero, fx: { fx1: { pivot: [0.29, 0.95, 0.6], boxes: [
    box(0.29, 0.85, 0.6, 0.3, 0.2, 0.18, "#f8e2b7"), box(0.29, 0.93, 0.95, 0.7, 0.05, 0.65, "#ffdd81"),
    box(0.29, 0.91, 1, 0.12, 0.1, 0.8, "#fff6d8"),
  ] } }, dance: () => [
    rotate("armR", [[0, 0, 0], [0.7, 0.7, 0.2], [1.1, 0.7, 0.2], [1.3, -1.57, 0], [2.1, -1.57, 0], [3, 0, 0]]),
    rotate("armL", [[0, 0, 0], [0.7, -0.8, -0.2], [1.3, 0.3, 0], [2.1, 0.3, 0], [3, 0, 0]]),
    rotate("body", [[0, 0, 0], [1.1, 0, -0.3], [1.3, 0, 0.3], [2.1, 0, 0.3], [3, 0, 0]]),
    effectPosition([[0, 0.29, 0.95, 0.6], [1.3, 0.29, 0.95, 0.6], [2, 0.29, 0.95, 1], [3, 0.29, 0.95, 0.6]]),
    effectScale([[0, HIDDEN_SCALE], [1.2, HIDDEN_SCALE], [1.35, 1], [1.9, 1.3], [2.2, HIDDEN_SCALE], [3, HIDDEN_SCALE]]),
  ] };
  return hero;
}
