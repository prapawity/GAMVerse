import * as THREE from "three";
import type { HeroMove } from "./heroAvatars";

const rotation = (bone: string, keys: readonly (readonly [number, number, number])[]) => new THREE.QuaternionKeyframeTrack(
  `${bone}.quaternion`, keys.map(key => key[0]), keys.flatMap(([, x, y]) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, 0, "YXZ")).toArray()));
const scale = (keys: readonly (readonly [number, number])[]) => new THREE.VectorKeyframeTrack(
  "fx1.scale", keys.map(key => key[0]), keys.flatMap(([, value]) => [value, value, value]));

export function zoroMove(): HeroMove {
  return { fx: { fx1: { pivot: [0, 0.9, 0.7], boxes: [
    [-0.32, 0.72, 0.7, 0.62, 0.06, 0.04, "#9af4d3", "fx1"],
    [0, 0.93, 0.74, 0.8, 0.06, 0.04, "#dcfff5", "fx1"],
    [0.32, 1.14, 0.7, 0.62, 0.06, 0.04, "#9af4d3", "fx1"],
  ] } }, dance: () => [
    rotation("armL", [[0, 0, 0], [0.6, -2.4, -0.4], [1.2, -2.4, -0.4], [1.45, -0.6, 0.5], [2.3, -0.6, 0.5], [3, 0, 0]]),
    rotation("armR", [[0, 0, 0], [0.6, -2.4, 0.4], [1.2, -2.4, 0.4], [1.45, -0.6, -0.5], [2.3, -0.6, -0.5], [3, 0, 0]]),
    rotation("body", [[0, 0, 0], [0.6, 0, -0.45], [1.2, 0, -0.45], [1.45, 0, 0.45], [2.3, 0, 0.45], [3, 0, 0]]),
    rotation("legL", [[0, 0, 0], [1.2, 0, 0], [1.45, -0.5, 0], [2.3, -0.5, 0], [3, 0, 0]]),
    scale([[0, 0.0001], [1.25, 0.0001], [1.5, 1], [2.0, 1.3], [2.4, 0.0001], [3, 0.0001]]),
  ] };
}
