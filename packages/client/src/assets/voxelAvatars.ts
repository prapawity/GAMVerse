import { petSpeciesDetails } from "./petSpeciesDetails";
import { sampleHeroDetails } from "./sampleHeroDetails";
import * as THREE from "three";
import type { Box } from "./boxModels/boxModelTypes";
import { FX_HIDDEN_SCALE, HERO_DANCE_S, heroFor, type AvatarBone, type AvatarBox, type HeroOutfit } from "./heroAvatars";

// GAMVerse's own blocky characters and pets, built from boxes in code. Every box is skinned rigidly to one bone (body,
// a leg or an arm), so the same model walks, runs, idles and sits through the clip names characterClips.ts and
// petModelInstance.ts already look for. Characters face +Z (the world's avatar forward); sizes are metres.

/** Characters are 1.5 m tall (people are at most 1.5 m, see world/characterModelFit.ts). */
const HIP_Y = 0.6, SHOULDER_Y = 1.0, LEG_X = 0.09, ARM_X = 0.29;
const WALK_S = 0.9, RUN_S = 0.55, IDLE_S = 2.4, CLIP_SAMPLES = 17;
const X_AXIS = new THREE.Vector3(1, 0, 0), Y_AXIS = new THREE.Vector3(0, 1, 0);

type Bone = AvatarBone;
type Vec3 = readonly [number, number, number];
type AvatarSpec = {
  boxes: AvatarBox[]; pivots: Partial<Record<Bone, Vec3>>; kind: "person" | "quadruped" | "biped" | "floater";
  /** Effect bones at the model root, hidden outside the Dance clip. */
  fxPivots?: Partial<Record<"fx1" | "fx2" | "fx3", Vec3>>;
  dance?: () => THREE.KeyframeTrack[];
};

/** Stable 32-bit hash of an id, so a character always gets the same look. */
function hash(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i += 1) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
}
const pick = <T,>(list: readonly T[], seed: number, salt: number): T => list[((seed >>> salt) ^ (seed >>> (salt + 7))) % list.length]!;

const SKIN = ["#f6d2b4", "#e8b48a", "#c98d60", "#9a6440", "#6e4428", "#f1c9a5"] as const;
const HAIR = ["#2b1d14", "#4a2f1f", "#8a5a2b", "#d9a35a", "#c2402f", "#1d1d24", "#e8e2d6", "#5b3f8f"] as const;
const SHIRT = ["#3f74c9", "#e04f5f", "#4aa36c", "#f2c14e", "#c25bd6", "#2bb3b1", "#e8742a", "#f2f2f0", "#2b2f36"] as const;
const PANTS = ["#2b3a55", "#3a3f47", "#6b4f3a", "#1f2a36", "#55606e", "#2f4a3a"] as const;
const SHOES = ["#2b2f36", "#f2f2f0", "#6b3f25", "#c2402f"] as const;
const EYE = "#1d1d24";

type Outfit = HeroOutfit;

/** Fixed looks for the themed presets; everyone else is mixed from the palettes by id. */
const THEMED: Record<string, Partial<Outfit>> = {
  "character-zombie-matt": { skin: "#8fbf7a", shirt: "#6b7f5a", pants: "#3a3f47", hairStyle: "short", hair: "#2b1d14" },
  "character-kaykit-barbarian": { shirt: "#8a5a2b", pants: "#4a2f1f", hairStyle: "helmet", hair: "#9aa3ad" },
  "character-kaykit-knight": { shirt: "#9aa3ad", pants: "#6b7480", hairStyle: "helmet", hair: "#c9d1d9" },
  "character-kaykit-mage": { shirt: "#5b3f8f", pants: "#3d2a63", hairStyle: "wizard", hair: "#5b3f8f" },
  "character-kaykit-ranger": { shirt: "#3f6b3a", pants: "#4a3a2a", hairStyle: "hood", hair: "#3f6b3a" },
  "character-kaykit-rogue": { shirt: "#2b2f36", pants: "#1d1d24", hairStyle: "short" },
  "character-kaykit-rogue-hooded": { shirt: "#2b2f36", pants: "#1d1d24", hairStyle: "hood", hair: "#3a3f47" },
};

export function characterOutfit(id: string): Outfit {
  const hero = heroFor(id);
  if (hero) return hero.outfit;
  const seed = hash(id);
  const female = /female|kate|samuela|jennifer|erika|lydia|olivia|rose/.test(id);
  const styles: Outfit["hairStyle"][] = female ? ["long", "bun", "long", "short"] : ["short", "short", "cap", "bald", "short"];
  return {
    skin: pick(SKIN, seed, 1), hair: pick(HAIR, seed, 5), shirt: pick(SHIRT, seed, 9), pants: pick(PANTS, seed, 13),
    shoes: pick(SHOES, seed, 17), hairStyle: pick(styles, seed, 21), ...THEMED[id],
  };
}

function personSpec(id: string): AvatarSpec {
  const o = characterOutfit(id);
  const b: AvatarBox[] = [];
  for (const [side, leg] of [[-1, "legL"], [1, "legR"]] as const) {
    b.push([side * LEG_X, 0.08, 0, 0.14, HIP_Y - 0.08, 0.16, o.pants, leg], [side * LEG_X, 0, 0.02, 0.15, 0.08, 0.2, o.shoes, leg]);
  }
  for (const [side, arm] of [[-1, "armL"], [1, "armR"]] as const) {
    b.push([side * ARM_X, 0.66, 0, 0.11, SHOULDER_Y + 0.03 - 0.66, 0.13, o.shirt, arm], [side * ARM_X, 0.57, 0, 0.1, 0.09, 0.11, o.skin, arm]);
  }
  b.push([0, HIP_Y, 0, 0.42, 0.06, 0.24, o.pants, "body"], [0, HIP_Y + 0.06, 0, 0.42, 0.4, 0.24, o.shirt, "body"], [0, 1.06, 0, 0.12, 0.03, 0.12, o.skin, "body"]);
  b.push([0, 1.09, 0, 0.34, 0.31, 0.32, o.skin, "body"]);
  b.push([-0.07, 1.22, 0.161, 0.05, 0.05, 0.01, EYE, "body"], [0.07, 1.22, 0.161, 0.05, 0.05, 0.01, EYE, "body"]);
  const hairTop: AvatarBox = [0, 1.38, -0.01, 0.36, 0.08, 0.34, o.hair, "body"];
  switch (o.hairStyle) {
    case "short": b.push(hairTop, [0, 1.26, -0.15, 0.36, 0.14, 0.04, o.hair, "body"]); break;
    case "long": b.push(hairTop, [0, 1.0, -0.16, 0.38, 0.4, 0.06, o.hair, "body"], [-0.18, 1.12, 0, 0.03, 0.28, 0.3, o.hair, "body"], [0.18, 1.12, 0, 0.03, 0.28, 0.3, o.hair, "body"]); break;
    case "bun": b.push(hairTop, [0, 1.26, -0.15, 0.36, 0.14, 0.04, o.hair, "body"], [0, 1.4, -0.12, 0.14, 0.12, 0.12, o.hair, "body"]); break;
    case "cap": b.push([0, 1.38, -0.01, 0.37, 0.08, 0.35, o.shirt, "body"], [0, 1.38, 0.2, 0.3, 0.03, 0.12, o.shirt, "body"]); break;
    case "hood": b.push([0, 1.38, -0.02, 0.4, 0.1, 0.38, o.hair, "body"], [-0.19, 1.08, -0.02, 0.03, 0.34, 0.36, o.hair, "body"], [0.19, 1.08, -0.02, 0.03, 0.34, 0.36, o.hair, "body"], [0, 1.08, -0.19, 0.4, 0.34, 0.03, o.hair, "body"]); break;
    case "wizard": b.push([0, 1.38, 0, 0.5, 0.04, 0.5, o.hair, "body"], [0, 1.42, 0, 0.3, 0.14, 0.3, o.hair, "body"], [0, 1.56, 0, 0.18, 0.12, 0.18, o.hair, "body"], [0, 1.68, 0, 0.08, 0.1, 0.08, "#f2c14e", "body"]); break;
    case "helmet": b.push([0, 1.36, 0, 0.38, 0.12, 0.36, o.hair, "body"], [-0.18, 1.12, 0, 0.03, 0.26, 0.34, o.hair, "body"], [0.18, 1.12, 0, 0.03, 0.26, 0.34, o.hair, "body"]); break;
    case "spiky": b.push(hairTop, [0, 1.26, -0.15, 0.36, 0.14, 0.04, o.hair, "body"],
      [-0.12, 1.44, 0, 0.09, 0.11, 0.09, o.hair, "body"], [0, 1.45, 0.04, 0.09, 0.14, 0.09, o.hair, "body"], [0.12, 1.44, 0, 0.09, 0.11, 0.09, o.hair, "body"], [0, 1.44, -0.12, 0.09, 0.11, 0.09, o.hair, "body"]); break;
    case "bald": break;
  }
  const spec: AvatarSpec = { boxes: b, kind: "person", pivots: { legL: [-LEG_X, HIP_Y, 0], legR: [LEG_X, HIP_Y, 0], armL: [-ARM_X, SHOULDER_Y, 0], armR: [ARM_X, SHOULDER_Y, 0] } };
  const hero = heroFor(id);
  if (hero) {
    b.push(...hero.extras, ...sampleHeroDetails(id));
    spec.fxPivots = {};
    for (const [bone, fx] of Object.entries(hero.fx) as ["fx1" | "fx2" | "fx3", { pivot: Vec3; boxes: AvatarBox[] }][]) { spec.fxPivots[bone] = fx.pivot; b.push(...fx.boxes); }
    spec.dance = hero.dance;
  }
  return spec;
}

// Pets: one generator per body plan, coloured by the animal's name.
const PET_COLOURS: readonly [RegExp, string, string][] = [
  [/panda|blacksheep|holstein|spotted|zebra|penguin|skull|orca/, "#f2f2f0", "#1d1d24"],
  [/cat|fox|tiger|red|carnotaurus|corgi|squirrel/, "#e8742a", "#f2f2f0"],
  [/dog|beaver|deer|doe|hare|bunny|marmot|calf|bull|rat|monkey|koala|hedgehog|owl|kiwi|goat|lamb|sheep/, "#a8754a", "#f1dcc0"],
  [/pig|piglet|flamingo|hog/, "#f2a6b4", "#e07a8f"],
  [/lion|giraffe|chick|bee|duck|yellow|rooster|toucan|bluetang/, "#f2c14e", "#2b2f36"],
  [/elephant|hippo|rhino|polar|seal|whale|shark|ghost|yeti|goose|pelican|eagle/, "#9aa3ad", "#f2f2f0"],
  [/frog|cactus|alien|demon|dino|ankylo|oviraptor|pachy|plesio|ptero|spino|stego|trex|tricer|caterpillar|tree|cthulhu|minion|green/, "#5fae5a", "#2f6b3a"],
  [/fish|jelly|fugu|anglerfish|crab|blue|parrot|macaw|peacock|hummingbird|platypus|cyclops|mushroom|bat/, "#3f9ad1", "#e04f5f"],
];
function petPlan(id: string): "quadruped" | "biped" | "floater" {
  if (/fish|shark|whale|jelly|fugu|bluetang|ghost|bee|bat|ptero|plesio|cthulhu|skull|mushroom/.test(id)) return "floater";
  if (/bird|chick|parrot|penguin|duck|owl|goose|rooster|eagle|flamingo|kiwi|macaw|peacock|pelican|toucan|hummingbird|chicken|minion|alien|cyclops|yeti|demon|trex|oviraptor|carnotaurus|spino|tree|cactus/.test(id)) return "biped";
  return "quadruped";
}

function petSpec(id: string): AvatarSpec {
  const [, main, accent] = PET_COLOURS.find(([pattern]) => pattern.test(id)) ?? [/./, "#c98d60", "#f1dcc0"];
  const kind = petPlan(id);
  const b: AvatarBox[] = [];
  const eyes = (y: number, z: number, spread: number) => b.push([-spread, y, z, 0.04, 0.04, 0.01, EYE, "body"], [spread, y, z, 0.04, 0.04, 0.01, EYE, "body"]);
  if (kind === "quadruped") {
    const big = /elephant|rhino|hippo|bull|cow|giraffe|lion|tiger|polar|ankylo|stego|tricer/.test(id) ? 1.3 : 1;
    const s = (v: number) => v * big;
    for (const [x, z, leg] of [[-1, 1, "legFL"], [1, 1, "legFR"], [-1, -1, "legBL"], [1, -1, "legBR"]] as const) b.push([x * s(0.09), 0, z * s(0.13), s(0.07), s(0.14), s(0.07), main, leg]);
    b.push([0, s(0.14), 0, s(0.26), s(0.16), s(0.38), main, "body"], [0, s(0.15), s(0.02), s(0.2), s(0.06), s(0.3), accent, "body"]);
    const neck = /giraffe/.test(id) ? s(0.32) : 0;
    b.push([0, s(0.22) + neck, s(0.24), s(0.2), s(0.18), s(0.18), main, "body"], [0, s(0.24) + neck, s(0.335), s(0.1), s(0.07), s(0.04), accent, "body"]);
    b.push([-s(0.07), s(0.4) + neck, s(0.22), s(0.05), s(0.06), s(0.04), main, "body"], [s(0.07), s(0.4) + neck, s(0.22), s(0.05), s(0.06), s(0.04), main, "body"]);
    eyes(s(0.32) + neck, s(0.331), s(0.05));
    b.push([0, s(0.24), -s(0.22), s(0.05), s(0.05), s(0.1), main, "tail"]);
    b.push(...petSpeciesDetails(id, kind, main, accent, big));
    return { boxes: b, kind, pivots: { legFL: [-s(0.09), s(0.14), s(0.13)], legFR: [s(0.09), s(0.14), s(0.13)], legBL: [-s(0.09), s(0.14), -s(0.13)], legBR: [s(0.09), s(0.14), -s(0.13)], tail: [0, s(0.26), -s(0.18)] } };
  }
  if (kind === "biped") {
    for (const [x, leg] of [[-1, "legL"], [1, "legR"]] as const) b.push([x * 0.06, 0, 0.02, 0.05, 0.12, 0.08, accent, leg]);
    b.push([0, 0.12, 0, 0.24, 0.26, 0.24, main, "body"], [0, 0.14, 0.115, 0.16, 0.16, 0.02, accent, "body"]);
    b.push([-0.13, 0.18, 0, 0.03, 0.14, 0.16, main, "armL"], [0.13, 0.18, 0, 0.03, 0.14, 0.16, main, "armR"]);
    b.push([0, 0.38, 0.02, 0.2, 0.16, 0.2, main, "body"], [0, 0.42, 0.13, 0.06, 0.04, 0.06, "#f2a33a", "body"]);
    eyes(0.47, 0.121, 0.05);
    b.push(...petSpeciesDetails(id, kind, main, accent));
    return { boxes: b, kind, pivots: { legL: [-0.06, 0.12, 0.02], legR: [0.06, 0.12, 0.02], armL: [-0.13, 0.3, 0], armR: [0.13, 0.3, 0] } };
  }
  // Floaters hover above the ground and only bob and wag their tail.
  b.push([0, 0.18, 0, 0.24, 0.2, 0.34, main, "body"], [0, 0.18, 0.06, 0.18, 0.08, 0.2, accent, "body"]);
  b.push([-0.15, 0.26, 0, 0.08, 0.02, 0.14, accent, "armL"], [0.15, 0.26, 0, 0.08, 0.02, 0.14, accent, "armR"]);
  eyes(0.3, 0.171, 0.06);
  b.push([0, 0.2, -0.22, 0.04, 0.14, 0.1, accent, "tail"]);
  b.push(...petSpeciesDetails(id, kind, main, accent));
  return { boxes: b, kind, pivots: { armL: [-0.11, 0.27, 0], armR: [0.11, 0.27, 0], tail: [0, 0.27, -0.17] } };
}

const specs = new Map<string, AvatarSpec>();
function specFor(id: string, pet: boolean): AvatarSpec {
  const key = (pet ? "pet:" : "char:") + id;
  let spec = specs.get(key);
  if (!spec) specs.set(key, spec = pet ? petSpec(id) : personSpec(id));
  return spec;
}

/** The avatar as plain boxes, for thumbnails and the 2D map (same Box format as prop box models). */
export const characterBoxes = (id: string): Box[] => specFor(id, false).boxes.filter((box) => !box[7].startsWith("fx")).map(([x, y, z, w, h, d, c]) => [x, y, z, w, h, d, c]);
export const petBoxes = (id: string): Box[] => specFor(id, true).boxes.map(([x, y, z, w, h, d, c]) => [x, y, z, w, h, d, c]);

function track(name: string, duration: number, sample: (phase: number) => THREE.Quaternion | THREE.Vector3) {
  const times = Array.from({ length: CLIP_SAMPLES }, (_, i) => (duration * i) / (CLIP_SAMPLES - 1));
  const values = times.flatMap((t) => sample((t / duration) * Math.PI * 2).toArray() as number[]);
  return sample(0) instanceof THREE.Quaternion ? new THREE.QuaternionKeyframeTrack(name, times, values) : new THREE.VectorKeyframeTrack(name, times, values);
}
const swing = (angle: number, axis = X_AXIS) => new THREE.Quaternion().setFromAxisAngle(axis, angle);

function clipsFor(spec: AvatarSpec, bones: Map<Bone, THREE.Bone>): THREE.AnimationClip[] {
  const body = bones.get("body")!;
  const bodyY = body.position.y;
  const gait = (duration: number, amplitude: number) => {
    const tracks: THREE.KeyframeTrack[] = [];
    const phaseOf: Partial<Record<Bone, number>> = { legL: 0, legR: Math.PI, armL: Math.PI, armR: 0, legFL: 0, legBR: 0, legFR: Math.PI, legBL: Math.PI };
    for (const [bone, phase] of Object.entries(phaseOf) as [Bone, number][]) {
      if (!bones.has(bone)) continue;
      const scale = bone.startsWith("arm") && spec.kind !== "person" ? 0.6 : 1;
      tracks.push(track(`${bone}.quaternion`, duration, (p) => swing(Math.sin(p + phase) * amplitude * scale)));
    }
    if (bones.has("tail")) tracks.push(track("tail.quaternion", duration, (p) => swing(Math.sin(p * 2) * 0.5, Y_AXIS)));
    tracks.push(track("body.position", duration, (p) => new THREE.Vector3(0, bodyY + Math.abs(Math.sin(p)) * amplitude * 0.04, 0)));
    return tracks;
  };
  const idle = new THREE.AnimationClip("Idle", IDLE_S, [
    track("body.position", IDLE_S, (p) => new THREE.Vector3(0, bodyY + (spec.kind === "floater" ? Math.sin(p) * 0.03 : (1 - Math.cos(p)) * 0.004), 0)),
    ...(bones.has("tail") ? [track("tail.quaternion", IDLE_S, (p) => swing(Math.sin(p * 2) * 0.25, Y_AXIS))] : []),
  ]);
  const clips = [idle, new THREE.AnimationClip("Walk", WALK_S, gait(WALK_S, 0.5)), new THREE.AnimationClip("Run", RUN_S, gait(RUN_S, 0.8))];
  if (spec.kind === "person") {
    // Seated: thighs forward, arms resting forward on the lap.
    const still = (q: THREE.Quaternion) => () => q;
    // The seat anchor is where the hips rest, so the sitting body drops by the hip height (less the thigh thickness).
    clips.push(new THREE.AnimationClip("Sit", 1, [
      track("body.position", 1, () => new THREE.Vector3(0, bodyY - (HIP_Y - 0.07), 0)),
      track("legL.quaternion", 1, still(swing(-Math.PI / 2))), track("legR.quaternion", 1, still(swing(-Math.PI / 2))),
      track("armL.quaternion", 1, still(swing(-0.5))), track("armR.quaternion", 1, still(swing(-0.5))),
    ]));
  }
  if (spec.fxPivots) {
    // Effects stay hidden, and the body whole, in every clip but the signature move.
    const reset = [...Object.keys(spec.fxPivots).map((bone) => track(`${bone}.scale`, 1, () => new THREE.Vector3(FX_HIDDEN_SCALE, FX_HIDDEN_SCALE, FX_HIDDEN_SCALE))),
      track("body.scale", 1, () => new THREE.Vector3(1, 1, 1))];
    for (const clip of clips) clip.tracks.push(...reset.map((t) => t.clone()));
  }
  if (spec.dance) clips.push(new THREE.AnimationClip("Dance", HERO_DANCE_S, spec.dance()));
  return clips;
}

const material = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });

/** A rigged, animated avatar: one skinned mesh, bones named after the body parts, and Idle/Walk/Run(/Sit) clips. */
function buildRigged(spec: AvatarSpec): { scene: THREE.Group; animations: THREE.AnimationClip[] } {
  const scene = new THREE.Group();
  const bones = new Map<Bone, THREE.Bone>();
  const body = new THREE.Bone();
  body.name = "body";
  scene.add(body);
  bones.set("body", body);
  const boneList: THREE.Bone[] = [body];
  for (const [name, [x, y, z]] of Object.entries(spec.pivots) as [Bone, readonly [number, number, number]][]) {
    const bone = new THREE.Bone();
    bone.name = name;
    bone.position.set(x, y, z);
    body.add(bone);
    bones.set(name, bone);
    boneList.push(bone);
  }
  const fxBones: THREE.Bone[] = [];
  for (const [name, [x, y, z]] of Object.entries(spec.fxPivots ?? {}) as [Bone, Vec3][]) {
    const bone = new THREE.Bone();
    bone.name = name;
    bone.position.set(x, y, z);
    scene.add(bone);
    bones.set(name, bone);
    boneList.push(bone);
    fxBones.push(bone);
  }
  const parts: THREE.BufferGeometry[] = [];
  const colour = new THREE.Color();
  for (const [x, y, z, w, h, d, c, boneName] of spec.boxes) {
    const geometry = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    geometry.translate(x, y + h / 2, z);
    const count = geometry.attributes.position!.count;
    colour.set(c);
    const colours = new Float32Array(count * 3), skinIndex = new Uint16Array(count * 4), skinWeight = new Float32Array(count * 4);
    const boneIndex = Math.max(0, boneList.findIndex((bone) => bone.name === boneName));
    for (let i = 0; i < count; i += 1) {
      colours.set([colour.r, colour.g, colour.b], i * 3);
      skinIndex[i * 4] = boneIndex;
      skinWeight[i * 4] = 1;
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
    geometry.setAttribute("skinIndex", new THREE.BufferAttribute(skinIndex, 4));
    geometry.setAttribute("skinWeight", new THREE.BufferAttribute(skinWeight, 4));
    parts.push(geometry);
  }
  const merged = mergeBoxGeometries(parts);
  const mesh = new THREE.SkinnedMesh(merged, material());
  mesh.name = "voxel-avatar";
  mesh.castShadow = true;
  scene.add(mesh);
  scene.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(boneList));
  // Bound at full size (a zero scale would make the bind matrices singular), then hidden until the move plays.
  for (const bone of fxBones) bone.scale.setScalar(FX_HIDDEN_SCALE);
  return { scene, animations: clipsFor(spec, bones) };
}

/** Concatenates non-indexed box geometries that share the same attributes. */
function mergeBoxGeometries(parts: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = new THREE.BufferGeometry();
  for (const name of ["position", "normal", "uv", "color", "skinIndex", "skinWeight"]) {
    const first = parts[0]!.attributes[name]!;
    const total = parts.reduce((sum, part) => sum + part.attributes[name]!.array.length, 0);
    const array = new (first.array.constructor as new (length: number) => Float32Array | Uint16Array)(total);
    let offset = 0;
    for (const part of parts) { array.set(part.attributes[name]!.array as ArrayLike<number>, offset); offset += part.attributes[name]!.array.length; }
    merged.setAttribute(name, new THREE.BufferAttribute(array, first.itemSize));
  }
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

export const buildVoxelCharacter = (id: string) => buildRigged(specFor(id, false));
export const buildVoxelPet = (id: string) => buildRigged(specFor(id, true));

/** URL scheme the GLTF loader understands for in-house pets (pets load through loadGltfAsset in several places). */
export const VOXEL_PET_URL_PREFIX = "voxel-pet:";
