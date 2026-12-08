import * as THREE from "three";

// GAMVerse's own shonen-style heroes: original designs (not based on any existing series). Each has an outfit,
// props skinned to its limbs, and a signature move that plays as its Dance clip, with glowing effect boxes skinned to
// "fx" bones that stay shrunk to nothing outside the move.

export type AvatarBone = "body" | "legL" | "legR" | "armL" | "armR" | "legFL" | "legFR" | "legBL" | "legBR" | "tail" | "fx1" | "fx2";
export type AvatarBox = readonly [x: number, y: number, z: number, w: number, h: number, d: number, color: string, bone: AvatarBone];
export type HairStyle = "short" | "long" | "bun" | "bald" | "cap" | "hood" | "wizard" | "helmet" | "spiky";
export type HeroOutfit = { skin: string; hair: string; shirt: string; pants: string; shoes: string; hairStyle: HairStyle };
type Vec = readonly [number, number, number];
export type Hero = {
  label: string;
  move: string;
  outfit: HeroOutfit;
  /** Clothing and held props, in model metres (front +z). */
  extras: AvatarBox[];
  /** Effect bones (children of the model root, not the body, so they survive the body vanishing) and their boxes. */
  fx: Partial<Record<"fx1" | "fx2", { pivot: Vec; boxes: AvatarBox[] }>>;
  dance: () => THREE.KeyframeTrack[];
};

/** Length of every signature move, looped while dancing. */
export const HERO_DANCE_S = 3;
/** Scale of an effect bone when hidden (a true zero would break the skinning matrices). */
export const FX_HIDDEN_SCALE = 1e-4;
const E = FX_HIDDEN_SCALE;

const euler = new THREE.Euler();
/** Bone rotation keys: [time, pitch about x, yaw about y]. Negative pitch lifts an arm forward. */
export function turn(bone: AvatarBone, keys: readonly (readonly [number, number, number?])[]): THREE.QuaternionKeyframeTrack {
  return new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, keys.map(([t]) => t),
    keys.flatMap(([, x, y = 0]) => new THREE.Quaternion().setFromEuler(euler.set(x, y, 0, "YXZ")).toArray()));
}
export function move(bone: AvatarBone, property: "position" | "scale", keys: readonly (readonly [number, number, number, number])[]): THREE.VectorKeyframeTrack {
  return new THREE.VectorKeyframeTrack(`${bone}.${property}`, keys.map(([t]) => t), keys.flatMap(([, x, y, z]) => [x, y, z]));
}
/** Uniform effect scale keys: [time, scale]. */
const grow = (bone: "fx1" | "fx2", keys: readonly (readonly [number, number])[]) => move(bone, "scale", keys.map(([t, s]) => [t, s, s, s] as const));
/** A full spin about y in small steps (quaternion keys interpolate the short way round). */
const spin = (bone: AvatarBone, from: number, to: number, turns: number, pitch = 0) =>
  turn(bone, Array.from({ length: turns * 8 + 1 }, (_, i) => [from + ((to - from) * i) / (turns * 8), pitch, (i * Math.PI) / 4] as const));

const ring = (cx: number, y: number, cz: number, r: number, h: number, colour: string, bone: AvatarBone): AvatarBox[] => [
  [cx, y, cz - r, r * 2, h, 0.06, colour, bone], [cx, y, cz + r, r * 2, h, 0.06, colour, bone],
  [cx - r, y, cz, 0.06, h, r * 2, colour, bone], [cx + r, y, cz, 0.06, h, r * 2, colour, bone],
];
const orb = (cx: number, cy: number, cz: number, size: number, outer: string, inner: string, bone: AvatarBone): AvatarBox[] => [
  [cx, cy - size / 2, cz, size, size, size, outer, bone], [cx, cy - size * 0.3, cz, size * 0.6, size * 0.6, size * 0.6, inner, bone],
  [cx, cy - 0.01, cz, size * 1.7, 0.02, 0.04, outer, bone], [cx, cy - 0.01, cz, 0.04, 0.02, size * 1.7, outer, bone],
];

export const HEROES: Record<string, Hero> = {
  "character-hero-kaze": {
    label: "Kaze · Wind Ninja", move: "Spiral Orb",
    outfit: { skin: "#f1c9a5", hair: "#1d1d24", shirt: "#24304f", pants: "#24304f", shoes: "#1d1d24", hairStyle: "spiky" },
    extras: [
      [0, 1.0, 0, 0.46, 0.08, 0.3, "#e8742a", "body"], [0.12, 0.7, -0.165, 0.1, 0.32, 0.04, "#e8742a", "body"],
      [0, 1.3, 0, 0.37, 0.05, 0.35, "#c2402f", "body"], [0, 0.64, 0, 0.43, 0.05, 0.25, "#e8742a", "body"],
    ],
    fx: { fx1: { pivot: [0.29, 1.0, 0.62], boxes: orb(0.29, 1.0, 0.62, 0.24, "#8fe9ff", "#ffffff", "fx1") } },
    dance: () => [
      turn("armR", [[0, 0], [0.5, -1.2], [0.9, -1.57], [2.2, -1.57], [2.5, -1.75], [3, 0]]),
      turn("armL", [[0, 0], [0.5, -1.2], [0.9, 0.5], [2.2, 0.6], [3, 0]]),
      turn("legL", [[0, 0], [2.2, 0], [2.5, -0.6], [2.8, -0.6], [3, 0]]),
      turn("legR", [[0, 0], [2.2, 0], [2.5, 0.4], [2.8, 0.4], [3, 0]]),
      move("body", "position", [[0, 0, 0, 0], [0.5, 0, -0.08, 0], [0.9, 0, 0, 0], [2.2, 0, 0, 0], [2.5, 0, -0.1, 0.3], [2.8, 0, -0.1, 0.3], [3, 0, 0, 0]]),
      grow("fx1", [[0, E], [0.8, E], [1.3, 1], [1.8, 0.8], [2.2, 1.1], [2.5, 1.6], [2.8, E], [3, E]]),
      spin("fx1", 0.8, 2.8, 4),
    ],
  },
  "character-hero-ren": {
    label: "Ren · Moon Blade", move: "Crescent Slash",
    outfit: { skin: "#e8b48a", hair: "#2b3a55", shirt: "#1f2a36", pants: "#1d1d24", shoes: "#2b2f36", hairStyle: "long" },
    extras: [
      [0, 0.28, -0.13, 0.44, 0.38, 0.04, "#1f2a36", "body"], [0, 0.66, 0.121, 0.12, 0.38, 0.01, "#f2f2f0", "body"],
      [0.29, 0.53, 0.02, 0.04, 0.1, 0.12, "#3a2a1a", "armR"], [0.29, 0.52, 0.1, 0.1, 0.06, 0.03, "#f2c14e", "armR"],
      [0.29, 0.53, 0.5, 0.03, 0.07, 0.78, "#dfe6ee", "armR"],
    ],
    fx: { fx1: { pivot: [0, 0.95, 0.85], boxes: Array.from({ length: 9 }, (_, i): AvatarBox => {
      const a = (i - 4) * 0.32;
      return [Math.sin(a) * 0.6, 0.95 + Math.cos(a) * 0.45 - 0.45 + (i - 4) * 0.05, 0.85, 0.16, 0.1, 0.05, i % 2 ? "#bfe6ff" : "#ffffff", "fx1"];
    }) } },
    dance: () => [
      turn("armR", [[0, 0], [0.6, -2.9], [1.2, -2.9], [1.45, -0.6], [2.4, -0.6], [3, 0]]),
      turn("armL", [[0, 0], [0.6, -0.5], [1.45, 0.3], [2.4, 0.3], [3, 0]]),
      turn("legL", [[0, 0], [1.2, 0], [1.45, -0.5], [2.4, -0.5], [3, 0]]),
      move("body", "position", [[0, 0, 0, 0], [1.2, 0, 0.02, -0.05], [1.45, 0, -0.08, 0.25], [2.4, 0, -0.08, 0.25], [3, 0, 0, 0]]),
      grow("fx1", [[0, E], [1.35, E], [1.5, 1], [2.2, 1.3], [2.5, E], [3, E]]),
    ],
  },
  "character-hero-sora": {
    label: "Sora · Star Sorcerer", move: "Twin Star Collapse",
    outfit: { skin: "#f6d2b4", hair: "#5b3f8f", shirt: "#3d2a63", pants: "#3d2a63", shoes: "#1d1d24", hairStyle: "hood" },
    extras: [
      [0, 0.66, 0.121, 0.06, 0.4, 0.01, "#f2c14e", "body"], [0, 0.15, 0, 0.46, 0.46, 0.28, "#3d2a63", "body"],
      [-0.07, 1.22, 0.162, 0.05, 0.05, 0.01, "#ffd35f", "body"], [0.07, 1.22, 0.162, 0.05, 0.05, 0.01, "#ffd35f", "body"],
    ],
    fx: {
      fx1: { pivot: [-0.5, 1.1, 0.45], boxes: orb(-0.5, 1.1, 0.45, 0.2, "#ff5a6e", "#ffd1d8", "fx1") },
      fx2: { pivot: [0.5, 1.1, 0.45], boxes: orb(0.5, 1.1, 0.45, 0.2, "#5aa8ff", "#d6ecff", "fx2") },
    },
    dance: () => [
      turn("armL", [[0, 0], [0.5, -1.3], [2.3, -1.3], [2.6, -2.6], [3, 0]]),
      turn("armR", [[0, 0], [0.5, -1.3], [2.3, -1.3], [2.6, -2.6], [3, 0]]),
      move("body", "position", [[0, 0, 0, 0], [0.9, 0, 0.15, 0], [2.3, 0, 0.18, 0], [2.6, 0, 0.05, 0], [3, 0, 0, 0]]),
      move("fx1", "position", [[0, -0.5, 1.1, 0.45], [0.9, -0.5, 1.1, 0.45], [2.0, 0, 1.15, 0.6], [3, -0.5, 1.1, 0.45]]),
      move("fx2", "position", [[0, 0.5, 1.1, 0.45], [0.9, 0.5, 1.1, 0.45], [2.0, 0, 1.15, 0.6], [3, 0.5, 1.1, 0.45]]),
      grow("fx1", [[0, E], [0.5, E], [0.9, 1], [2.0, 1], [2.3, 2.2], [2.6, E], [3, E]]),
      grow("fx2", [[0, E], [0.5, E], [0.9, 1], [2.0, 1], [2.3, 2.2], [2.6, E], [3, E]]),
    ],
  },
  "character-hero-rocco": {
    label: "Rocco · Storm Captain", move: "Cannon Barrage",
    outfit: { skin: "#c98d60", hair: "#2b1d14", shirt: "#2f6b3a", pants: "#6b4f3a", shoes: "#2b1d14", hairStyle: "short" },
    extras: [
      [0, 1.38, 0, 0.56, 0.04, 0.48, "#3a2a1a", "body"], [0, 1.42, 0, 0.36, 0.12, 0.32, "#3a2a1a", "body"], [0, 1.42, 0, 0.37, 0.03, 0.33, "#f2c14e", "body"],
      [-0.07, 1.2, 0.162, 0.08, 0.08, 0.01, "#1d1d24", "body"], [0, 1.27, 0.162, 0.34, 0.02, 0.01, "#1d1d24", "body"],
      [0, 0.32, -0.13, 0.44, 0.34, 0.04, "#2f6b3a", "body"], [0, 0.78, 0.121, 0.1, 0.24, 0.01, "#c98d60", "body"],
    ],
    fx: { fx1: { pivot: [0, 1.0, 0.7], boxes: [[-0.28, 0.82], [-0.1, 1.08], [0.08, 0.9], [0.26, 1.12], [-0.2, 1.2], [0.18, 0.78]].flatMap(([x, y], i): AvatarBox[] => [
      [x!, y!, 0.68 + (i % 2) * 0.08, 0.13, 0.13, 0.13, "#f1c9a5", "fx1"], [x!, y! + 0.03, 0.56 + (i % 2) * 0.08, 0.08, 0.07, 0.14, "#ffb347", "fx1"]]) } },
    dance: () => {
      const punches = Array.from({ length: 21 }, (_, i) => 0.4 + i * 0.1);
      return [
        turn("armL", [[0, 0], ...punches.map((t, i) => [t, i % 2 ? -1.57 : -0.3] as const), [2.8, 0], [3, 0]]),
        turn("armR", [[0, 0], ...punches.map((t, i) => [t, i % 2 ? -0.3 : -1.57] as const), [2.8, 0], [3, 0]]),
        turn("legL", [[0, 0], [0.4, -0.35], [2.5, -0.35], [3, 0]]), turn("legR", [[0, 0], [0.4, 0.3], [2.5, 0.3], [3, 0]]),
        move("body", "position", [[0, 0, 0, 0], [0.4, 0, -0.06, 0.1], [2.5, 0, -0.06, 0.1], [3, 0, 0, 0]]),
        grow("fx1", [[0, E], [0.35, E], ...punches.map((t, i) => [t, i % 2 ? 0.75 : 1.1] as const), [2.5, E], [3, E]]),
      ];
    },
  },
  "character-hero-yami": {
    label: "Yami · Shade Reaper", move: "Shadow Step",
    outfit: { skin: "#f1c9a5", hair: "#1d1d24", shirt: "#1d1d24", pants: "#1d1d24", shoes: "#1d1d24", hairStyle: "spiky" },
    extras: [
      [0, 0.62, 0, 0.43, 0.06, 0.25, "#f2f2f0", "body"], [0, 0.2, 0, 0.44, 0.42, 0.26, "#1d1d24", "body"], [0, 0.98, 0, 0.3, 0.06, 0.26, "#f2f2f0", "body"],
      [0.29, 0.1, 0.06, 0.04, 1.2, 0.04, "#4a2f1f", "armR"], [0.29, 1.24, 0.2, 0.02, 0.08, 0.32, "#c9d1d9", "armR"], [0.29, 1.14, 0.33, 0.02, 0.1, 0.06, "#c9d1d9", "armR"],
    ],
    fx: { fx1: { pivot: [0, 0.05, 0], boxes: [...ring(0, 0.02, 0, 0.45, 0.12, "#8a5cd6", "fx1"), ...ring(0, 0.1, 0, 0.3, 0.16, "#3d2a63", "fx1"),
      [0.32, 0.02, 0.32, 0.14, 0.2, 0.14, "#b48cff", "fx1"], [-0.32, 0.02, -0.32, 0.14, 0.2, 0.14, "#b48cff", "fx1"]] } },
    dance: () => [
      spin("body", 0.2, 1.0, 2),
      turn("armR", [[0, 0], [0.2, -1.0], [1.0, -2.4], [2.0, -2.4], [2.4, -0.8], [3, 0]]),
      move("body", "scale", [[0, 1, 1, 1], [1.0, 1, 1, 1], [1.2, E, E, E], [1.8, E, E, E], [2.0, 1, 1, 1], [3, 1, 1, 1]]),
      move("body", "position", [[0, 0, 0, 0], [1.79, 0, 0, 0], [1.8, 0, 0, 0.5], [2.8, 0, 0, 0.5], [3, 0, 0, 0]]),
      grow("fx1", [[0, E], [1.0, E], [1.2, 1.4], [1.8, 1.0], [2.0, 1.6], [2.3, E], [3, E]]),
    ],
  },
  "character-hero-gou": {
    label: "Gou · Iron Fist", move: "Ground Breaker",
    outfit: { skin: "#9a6440", hair: "#e8742a", shirt: "#c2402f", pants: "#2b2f36", shoes: "#f2f2f0", hairStyle: "spiky" },
    extras: [
      [-0.29, 0.55, 0, 0.12, 0.13, 0.14, "#f2f2f0", "armL"], [0.29, 0.55, 0, 0.12, 0.13, 0.14, "#f2f2f0", "armR"],
      [0, 0.62, 0, 0.43, 0.05, 0.25, "#f2c14e", "body"],
    ],
    fx: { fx1: { pivot: [0, 0.03, 0.2], boxes: [...ring(0, 0.0, 0.2, 0.55, 0.08, "#ffb347", "fx1"), ...ring(0, 0.0, 0.2, 0.35, 0.12, "#ffe08a", "fx1"),
      [0.5, 0.0, 0.7, 0.14, 0.14, 0.12, "#8a6a4a", "fx1"], [-0.55, 0.0, -0.2, 0.12, 0.18, 0.12, "#8a6a4a", "fx1"], [0.1, 0.0, -0.4, 0.1, 0.12, 0.1, "#8a6a4a", "fx1"]] } },
    dance: () => [
      move("body", "position", [[0, 0, 0, 0], [0.5, 0, -0.12, 0], [0.9, 0, 0.7, 0], [1.3, 0, 0.75, 0.05], [1.5, 0, -0.12, 0.1], [2.4, 0, -0.12, 0.1], [3, 0, 0, 0]]),
      turn("armL", [[0, 0], [0.5, 0.4], [0.9, -2.9], [1.3, -2.9], [1.5, -0.4], [2.4, -0.4], [3, 0]]),
      turn("armR", [[0, 0], [0.5, 0.4], [0.9, -2.9], [1.3, -2.9], [1.5, -0.4], [2.4, -0.4], [3, 0]]),
      turn("legL", [[0, 0], [0.5, -0.4], [0.9, 0.2], [1.5, -0.6], [2.4, -0.6], [3, 0]]),
      turn("legR", [[0, 0], [0.5, -0.4], [0.9, 0.2], [1.5, 0.3], [2.4, 0.3], [3, 0]]),
      grow("fx1", [[0, E], [1.45, E], [1.55, 0.6], [2.2, 2.4], [2.5, E], [3, E]]),
    ],
  },
};

export const heroFor = (id: string): Hero | undefined => HEROES[id];
