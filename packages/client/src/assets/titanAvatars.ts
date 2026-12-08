import * as THREE from "three";
import type { AvatarBone, AvatarBox, Hero, HeroOutfit } from "./heroAvatars";

const HIDDEN = 0.0001;
type Turn = readonly [seconds: number, pitchRad: number, yawRad?: number];
type Position = readonly [seconds: number, xM: number, yM: number, zM: number];
const box = (x: number, y: number, z: number, w: number, h: number, d: number, color: string, bone: AvatarBone = "body"): AvatarBox => [x, y, z, w, h, d, color, bone];
const fx = (x: number, y: number, z: number, w: number, h: number, d: number, color: string) => box(x, y, z, w, h, d, color, "fx1");
const turn = (bone: AvatarBone, keys: readonly Turn[]) => new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, keys.map(k => k[0]), keys.flatMap(([, x, y = 0]) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, 0, "YXZ")).toArray()));
const move = (keys: readonly Position[]) => new THREE.VectorKeyframeTrack("body.position", keys.map(k => k[0]), keys.flatMap(([, x, y, z]) => [x, y, z]));
const grow = (keys: readonly (readonly [number, number])[]) => new THREE.VectorKeyframeTrack("fx1.scale", keys.map(k => k[0]), keys.flatMap(([, value]) => [value, value, value]));
const gear = (): AvatarBox[] => [
  box(-0.25, 0.6, 0, 0.13, 0.22, 0.2, "#aab2b0"), box(0.25, 0.6, 0, 0.13, 0.22, 0.2, "#aab2b0"),
  box(0, 0.65, 0.13, 0.43, 0.06, 0.02, "#76513a"), box(-0.11, 0.69, 0.13, 0.04, 0.32, 0.02, "#76513a"), box(0.11, 0.69, 0.13, 0.04, 0.32, 0.02, "#76513a"),
  box(-0.29, 0.53, 0.42, 0.035, 0.055, 0.55, "#dce5e2", "armL"), box(0.29, 0.53, 0.42, 0.035, 0.055, 0.55, "#dce5e2", "armR"),
  box(0, 0.74, -0.15, 0.43, 0.35, 0.035, "#617b58"),
];
const slash = (color: string): AvatarBox[] => [fx(-0.28, 0.62, 0.7, 0.14, 0.15, 0.05, color), fx(-0.1, 0.82, 0.72, 0.15, 0.15, 0.05, "#edf9f8"), fx(0.1, 1.02, 0.74, 0.15, 0.15, 0.05, color), fx(0.28, 1.22, 0.76, 0.14, 0.15, 0.05, "#edf9f8")];
const flash = (color: string, inner: string): AvatarBox[] => [fx(-0.3, 0.48, 0.7, 0.1, 0.42, 0.06, color), fx(-0.1, 0.7, 0.72, 0.12, 0.38, 0.06, inner), fx(0.12, 0.55, 0.7, 0.11, 0.48, 0.06, color), fx(0.32, 0.78, 0.72, 0.1, 0.4, 0.06, inner)];
type Design = { label: string; technique: string; outfit: HeroOutfit; details: AvatarBox[]; effects: AvatarBox[];
  right: readonly Turn[]; left: readonly Turn[]; leg: readonly Turn[]; body: readonly Turn[]; position: readonly Position[]; visibility: readonly (readonly [number, number])[] };
const scout = (hair: string, style: HeroOutfit["hairStyle"] = "short"): HeroOutfit => ({ skin: "#f1c9a5", hair, shirt: "#9a7556", pants: "#ddd9cb", shoes: "#654b3c", hairStyle: style });
const titan = (skin: string, hair: string, style: HeroOutfit["hairStyle"]): HeroOutfit => ({ skin, hair, shirt: skin, pants: skin, shoes: skin, hairStyle: style });
const DESIGNS: Record<string, Design> = {
  "character-aot-eren": {
    label: "Eren", technique: "Titan Strike", outfit: scout("#594535"), details: [...gear(), box(0, 0.95, 0.13, 0.2, 0.08, 0.02, "#e0e0d2")],
    effects: flash("#f1cb58", "#fff1a8"), right: [[0, 0], [0.6, -1.3], [1.2, -1.3], [1.45, -0.35, -0.4], [2.1, -0.35, -0.4], [3, 0]], left: [[0, 0], [0.6, -0.8], [1.45, -1.7], [2.1, -1.7], [3, 0]], leg: [[0, 0], [0.6, -0.4], [1.45, -0.8], [2.1, -0.8], [3, 0]], body: [[0, 0], [1.2, 0, -0.3], [1.45, 0.25, 0.4], [2.1, 0.25, 0.4], [3, 0]], position: [[0, 0, 0, 0], [0.6, 0, 0.15, 0], [1.2, 0, 0.15, 0], [1.45, 0, 0.05, 0.25], [2.1, 0, 0.05, 0.25], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [1.1, HIDDEN], [1.5, 1], [2, 1.3], [2.3, HIDDEN], [3, HIDDEN]],
  },
  "character-aot-mikasa": {
    label: "Mikasa", technique: "Twin Blade Assault", outfit: scout("#24252c"), details: [...gear(), box(0, 1.01, 0, 0.34, 0.09, 0.28, "#ac3d42"), box(0.1, 0.76, 0.14, 0.1, 0.27, 0.025, "#ac3d42")], effects: slash("#a4d9e6"),
    right: [[0, 0], [0.55, -2.5, 0.4], [1.2, -2.5, 0.4], [1.45, -0.45, -0.5], [2.1, -0.45, -0.5], [3, 0]], left: [[0, 0], [0.55, -2.5, -0.4], [1.2, -2.5, -0.4], [1.45, -0.45, 0.5], [2.1, -0.45, 0.5], [3, 0]], leg: [[0, 0], [0.55, -0.4], [1.45, -0.85], [2.1, -0.85], [3, 0]], body: [[0, 0], [1.2, -0.2, -0.4], [1.45, 0.35, 0.5], [2.1, 0.35, 0.5], [3, 0]], position: [[0, 0, 0, 0], [0.55, 0, 0.3, 0], [1.2, 0, 0.3, 0], [1.45, 0, 0.15, 0.35], [2.1, 0, 0.15, 0.35], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [1.15, HIDDEN], [1.5, 1], [2, 1.3], [2.3, HIDDEN], [3, HIDDEN]],
  },
  "character-aot-armin": {
    label: "Armin", technique: "Signal Flare", outfit: scout("#e0c77e"), details: [...gear(), box(0.29, 0.57, 0.1, 0.06, 0.07, 0.18, "#7b5f48", "armR")], effects: [fx(0, 0.9, 0.7, 0.18, 0.18, 0.15, "#f16e59"), fx(0, 1.1, 0.7, 0.13, 0.13, 0.1, "#ffbd74"), fx(-0.17, 1.16, 0.7, 0.12, 0.12, 0.1, "#f16e59"), fx(0.17, 1.2, 0.7, 0.12, 0.12, 0.1, "#f16e59")],
    right: [[0, 0], [0.7, -2.7], [2.2, -2.7], [3, 0]], left: [[0, 0], [0.7, -0.3], [2.2, -0.3], [3, 0]], leg: [[0, 0], [0.7, -0.2], [2.2, -0.2], [3, 0]], body: [[0, 0], [0.7, 0, -0.12], [2.2, 0, 0.12], [3, 0]], position: [[0, 0, 0, 0], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [0.9, HIDDEN], [1.3, 0.8], [1.7, 1.3], [2.2, 1], [2.5, HIDDEN], [3, HIDDEN]],
  },
  "character-aot-levi": {
    label: "Levi", technique: "Spinning Blade Strike", outfit: scout("#27272c"), details: [...gear(), box(0, 1.02, 0, 0.34, 0.08, 0.27, "#f0f0e8")], effects: slash("#c8edf2"),
    right: [[0, 0], [0.5, -1.8, 0.5], [1.1, -1.8, 0.5], [1.4, -0.5, -0.5], [1.8, -1.8, 0.5], [2.1, -0.5, -0.5], [3, 0]], left: [[0, 0], [0.5, -1.8, -0.5], [1.1, -1.8, -0.5], [1.4, -0.5, 0.5], [1.8, -1.8, -0.5], [2.1, -0.5, 0.5], [3, 0]], leg: [[0, 0], [0.5, -0.5], [1.4, -1], [2.1, -1], [3, 0]], body: [[0, 0], [0.5, 0.25, -0.5], [1.4, 0.35, 0.5], [1.8, 0.25, -0.5], [2.1, 0.35, 0.5], [3, 0]], position: [[0, 0, 0, 0], [0.5, 0, 0.3, 0], [1.1, 0, 0.3, 0], [1.4, 0, 0.2, 0.3], [2.1, 0, 0.2, 0.3], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [1.1, HIDDEN], [1.4, 1], [1.7, 0.6], [2, 1.2], [2.3, HIDDEN], [3, HIDDEN]],
  },
  "character-aot-erwin": {
    label: "Erwin", technique: "Forward Charge", outfit: scout("#d6c28f"), details: [...gear(), box(0, 1.03, 0, 0.34, 0.08, 0.27, "#f0f0e8"), box(0.29, 0.54, 0.42, 0.05, 0.08, 0.55, "#dce5e2", "armR")], effects: [fx(-0.35, 0.12, 0.65, 0.16, 0.16, 0.1, "#e8e6dc"), fx(-0.1, 0.18, 0.7, 0.17, 0.13, 0.1, "#cbd7d3"), fx(0.15, 0.12, 0.75, 0.18, 0.16, 0.1, "#e8e6dc"), fx(0.35, 0.2, 0.8, 0.12, 0.12, 0.1, "#cbd7d3")],
    right: [[0, 0], [0.7, -2.8], [1.4, -2.8], [1.65, -1.5], [2.2, -1.5], [3, 0]], left: [[0, 0], [0.7, -0.4], [1.65, 0.4], [3, 0]], leg: [[0, 0], [0.7, -0.4], [1.65, -0.8], [2.2, -0.8], [3, 0]], body: [[0, 0], [0.7, 0.15], [1.65, 0.4], [2.2, 0.4], [3, 0]], position: [[0, 0, 0, 0], [0.7, 0, 0, 0], [1.4, 0, 0, 0], [1.65, 0, 0.05, 0.35], [2.2, 0, 0.05, 0.35], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [1.1, HIDDEN], [1.5, 1], [2.1, 1.3], [2.4, HIDDEN], [3, HIDDEN]],
  },
  "character-aot-hange": {
    label: "Hange", technique: "Thunder Spear", outfit: scout("#69523f", "long"), details: [...gear(), box(-0.07, 1.22, 0.17, 0.09, 0.07, 0.02, "#73675c"), box(0.07, 1.22, 0.17, 0.09, 0.07, 0.02, "#73675c"), box(0.29, 0.56, 0.35, 0.05, 0.06, 0.6, "#909998", "armR")], effects: [fx(0, 0.8, 0.72, 0.2, 0.2, 0.2, "#ffe49b"), fx(-0.2, 0.7, 0.72, 0.16, 0.16, 0.1, "#ef874d"), fx(0.2, 0.7, 0.72, 0.16, 0.16, 0.1, "#ef874d"), fx(0, 1.05, 0.72, 0.12, 0.16, 0.1, "#fff3ca")],
    right: [[0, 0], [0.6, -1.2, -0.2], [1.3, -1.2, -0.2], [1.55, -1.7], [2.2, -1.7], [3, 0]], left: [[0, 0], [0.6, -0.8], [1.55, 0.3], [3, 0]], leg: [[0, 0], [0.6, -0.3], [1.55, -0.65], [2.2, -0.65], [3, 0]], body: [[0, 0], [1.3, 0, -0.3], [1.55, 0.15, 0.25], [2.2, 0.15, 0.25], [3, 0]], position: [[0, 0, 0, 0], [0.6, 0, 0.15, 0], [1.3, 0, 0.15, 0], [1.55, 0, 0.05, 0.2], [2.2, 0, 0.05, 0.2], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [1.3, HIDDEN], [1.6, 1], [2.1, 1.4], [2.4, HIDDEN], [3, HIDDEN]],
  },
  "character-aot-attack-titan": {
    label: "Attack Titan", technique: "Titan Punch", outfit: titan("#b98b72", "#3f342e", "long"), details: [box(0, 1.11, 0.17, 0.29, 0.11, 0.035, "#e4c7a6"), box(0, 1.18, 0.19, 0.27, 0.025, 0.02, "#704d43"), box(-0.17, 1.28, 0, 0.07, 0.12, 0.08, "#b98b72"), box(0.17, 1.28, 0, 0.07, 0.12, 0.08, "#b98b72")], effects: [fx(0.28, 0.8, 0.7, 0.25, 0.2, 0.2, "#b98b72"), fx(0.28, 0.88, 0.95, 0.6, 0.06, 0.5, "#efe0ba"), fx(-0.22, 0.75, 0.7, 0.12, 0.16, 0.1, "#d5b99a"), fx(0.42, 1.02, 0.7, 0.12, 0.16, 0.1, "#d5b99a")],
    right: [[0, 0], [0.6, 0.7], [1.2, 0.7], [1.45, -1.6], [2.1, -1.6], [3, 0]], left: [[0, 0], [0.6, -0.7], [1.45, 0.4], [3, 0]], leg: [[0, 0], [0.6, -0.4], [1.45, -0.8], [2.1, -0.8], [3, 0]], body: [[0, 0], [1.2, 0, -0.35], [1.45, 0.3, 0.4], [2.1, 0.3, 0.4], [3, 0]], position: [[0, 0, 0, 0], [0.6, 0, -0.08, 0], [1.2, 0, -0.08, 0], [1.45, 0, -0.08, 0.25], [2.1, 0, -0.08, 0.25], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [1.2, HIDDEN], [1.5, 1], [2, 1.3], [2.3, HIDDEN], [3, HIDDEN]],
  },
  "character-aot-colossal-titan": {
    label: "Colossal Titan", technique: "Steam Burst", outfit: titan("#b96054", "#b96054", "bald"), details: [box(0, 1.12, 0.17, 0.3, 0.22, 0.025, "#e6c2a4"), box(-0.07, 1.22, 0.19, 0.05, 0.05, 0.02, "#693a36"), box(0.07, 1.22, 0.19, 0.05, 0.05, 0.02, "#693a36"), box(0, 0.68, 0.13, 0.07, 0.34, 0.025, "#efd3b8"), box(-0.13, 0.72, 0.13, 0.06, 0.28, 0.025, "#d79987"), box(0.13, 0.72, 0.13, 0.06, 0.28, 0.025, "#d79987")], effects: [fx(-0.36, 0.25, 0.65, 0.3, 0.28, 0.15, "#e4e8df"), fx(0.36, 0.25, 0.65, 0.3, 0.28, 0.15, "#e4e8df"), fx(-0.2, 0.6, 0.7, 0.34, 0.32, 0.15, "#f7f7ec"), fx(0.2, 0.6, 0.7, 0.34, 0.32, 0.15, "#f7f7ec"), fx(0, 0.95, 0.72, 0.4, 0.24, 0.15, "#e4e8df")],
    right: [[0, 0], [0.8, -1.1, -0.4], [2.2, -1.1, -0.4], [3, 0]], left: [[0, 0], [0.8, -1.1, 0.4], [2.2, -1.1, 0.4], [3, 0]], leg: [[0, 0], [0.8, -0.15], [2.2, -0.15], [3, 0]], body: [[0, 0], [0.8, -0.1], [1.6, 0.15], [2.2, -0.1], [3, 0]], position: [[0, 0, 0, 0], [0.8, 0, -0.05, 0], [2.2, 0, -0.05, 0], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [0.7, HIDDEN], [1.2, 0.8], [1.7, 1.5], [2.2, 1.3], [2.5, HIDDEN], [3, HIDDEN]],
  },
  "character-aot-armored-titan": {
    label: "Armored Titan", technique: "Armored Charge", outfit: titan("#c49c7b", "#d2bb81", "short"), details: [box(0, 1.14, 0.17, 0.32, 0.18, 0.03, "#ddc39b"), box(-0.07, 1.22, 0.19, 0.05, 0.05, 0.02, "#493b34"), box(0.07, 1.22, 0.19, 0.05, 0.05, 0.02, "#493b34"), box(0, 0.72, 0.13, 0.38, 0.25, 0.035, "#dec49a"), box(0, 0.82, 0.155, 0.36, 0.035, 0.02, "#a67b62"), box(-0.29, 0.7, 0, 0.15, 0.26, 0.15, "#ddc39b", "armL"), box(0.29, 0.7, 0, 0.15, 0.26, 0.15, "#ddc39b", "armR")], effects: [fx(-0.3, 0.08, 0.68, 0.16, 0.22, 0.12, "#b69b80"), fx(-0.1, 0.12, 0.72, 0.2, 0.18, 0.12, "#dccbb1"), fx(0.12, 0.1, 0.76, 0.2, 0.21, 0.12, "#b69b80"), fx(0.32, 0.08, 0.8, 0.16, 0.22, 0.12, "#dccbb1")],
    right: [[0, 0], [0.55, -1.4], [1.2, -1.4], [1.45, -1.7], [2.1, -1.7], [3, 0]], left: [[0, 0], [0.55, -1], [1.45, -1.4], [2.1, -1.4], [3, 0]], leg: [[0, 0], [0.55, -0.5], [1.45, -1], [2.1, -1], [3, 0]], body: [[0, 0], [0.55, 0.3], [1.45, 0.55], [2.1, 0.55], [3, 0]], position: [[0, 0, 0, 0], [0.55, 0, -0.12, 0], [1.2, 0, -0.12, 0], [1.45, 0, -0.1, 0.4], [2.1, 0, -0.1, 0.4], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [1.1, HIDDEN], [1.45, 1], [2.1, 1.3], [2.35, HIDDEN], [3, HIDDEN]],
  },
  "character-aot-female-titan": {
    label: "Female Titan", technique: "Hardened Kick", outfit: titan("#d1ae92", "#d8c47d", "short"), details: [box(0, 1.12, 0.17, 0.32, 0.17, 0.03, "#d47d6e"), box(-0.07, 1.22, 0.19, 0.05, 0.05, 0.02, "#608f9a"), box(0.07, 1.22, 0.19, 0.05, 0.05, 0.02, "#608f9a"), box(-0.12, 0.72, 0.13, 0.09, 0.25, 0.025, "#bd7867"), box(0.12, 0.72, 0.13, 0.09, 0.25, 0.025, "#bd7867")], effects: [fx(-0.25, 0.5, 0.68, 0.12, 0.14, 0.1, "#dce9e5"), fx(-0.08, 0.66, 0.72, 0.14, 0.14, 0.1, "#a9cbd1"), fx(0.1, 0.82, 0.76, 0.14, 0.14, 0.1, "#dce9e5"), fx(0.28, 0.98, 0.8, 0.12, 0.14, 0.1, "#a9cbd1")],
    right: [[0, 0], [0.6, 0.4], [1.3, 0.4], [1.55, -0.7], [2.2, -0.7], [3, 0]], left: [[0, 0], [0.6, -0.8], [1.55, 0.4], [3, 0]], leg: [[0, 0], [0.6, 0.4], [1.3, 0.4], [1.55, -1.9], [2.2, -1.9], [3, 0]], body: [[0, 0], [1.3, 0, -0.3], [1.55, -0.25, 0.4], [2.2, -0.25, 0.4], [3, 0]], position: [[0, 0, 0, 0], [0.6, 0, 0.1, 0], [1.3, 0, 0.1, 0], [1.55, 0, 0.1, 0.2], [2.2, 0, 0.1, 0.2], [3, 0, 0, 0]], visibility: [[0, HIDDEN], [1.3, HIDDEN], [1.55, 1], [2.1, 1.3], [2.4, HIDDEN], [3, HIDDEN]],
  },
};

/** Chibi presets use the normal avatar dimensions and collision; Titan identity is conveyed visually. */
export function titanAvatars(): Record<string, Hero> {
  return Object.fromEntries(Object.entries(DESIGNS).map(([id, design]) => [id, {
    label: design.label, move: design.technique, outfit: design.outfit, extras: design.details,
    fx: { fx1: { pivot: [0, 0.9, 0.7], boxes: design.effects } },
    dance: () => [turn("armR", design.right), turn("armL", design.left), turn("legL", design.leg), turn("body", design.body), move(design.position), grow(design.visibility)],
  }]));
}
