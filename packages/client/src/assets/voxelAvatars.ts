import { petSpeciesDetails } from "./petSpeciesDetails";
import * as THREE from "three";
import type { Box } from "./boxModels/boxModelTypes";
import type { AvatarBone, AvatarBox } from "./heroAvatars";

// The pets that walk beside people, built from boxes in code. Every box is skinned rigidly to one bone (body, a leg, a
// wing or the tail). Pets face +Z (the world's forward); sizes are metres. People are figures/personRig.ts.

const WALK_S = 0.9, RUN_S = 0.55, IDLE_S = 2.4, CLIP_SAMPLES = 17;
const X_AXIS = new THREE.Vector3(1, 0, 0), Y_AXIS = new THREE.Vector3(0, 1, 0);

type Bone = AvatarBone;
type Vec3 = readonly [number, number, number];
type PetSpec = { boxes: AvatarBox[]; pivots: Partial<Record<Bone, Vec3>>; kind: "quadruped" | "biped" | "floater" };

const EYE = "#1d1d24";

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

function petSpec(id: string): PetSpec {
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

const specs = new Map<string, PetSpec>();
function specFor(id: string): PetSpec {
  let spec = specs.get(id);
  if (!spec) specs.set(id, spec = petSpec(id));
  return spec;
}

/** The pet as plain boxes, for thumbnails (same Box format as the other box models). */
export const petBoxes = (id: string): Box[] => specFor(id).boxes.map(([x, y, z, w, h, d, c]) => [x, y, z, w, h, d, c]);

function track(name: string, duration: number, sample: (phase: number) => THREE.Quaternion | THREE.Vector3) {
  const times = Array.from({ length: CLIP_SAMPLES }, (_, i) => (duration * i) / (CLIP_SAMPLES - 1));
  const values = times.flatMap((t) => sample((t / duration) * Math.PI * 2).toArray() as number[]);
  return sample(0) instanceof THREE.Quaternion ? new THREE.QuaternionKeyframeTrack(name, times, values) : new THREE.VectorKeyframeTrack(name, times, values);
}
const swing = (angle: number, axis = X_AXIS) => new THREE.Quaternion().setFromAxisAngle(axis, angle);

function clipsFor(spec: PetSpec, bones: Map<Bone, THREE.Bone>): THREE.AnimationClip[] {
  const body = bones.get("body")!;
  const bodyY = body.position.y;
  const gait = (duration: number, amplitude: number) => {
    const tracks: THREE.KeyframeTrack[] = [];
    const phaseOf: Partial<Record<Bone, number>> = { legL: 0, legR: Math.PI, armL: Math.PI, armR: 0, legFL: 0, legBR: 0, legFR: Math.PI, legBL: Math.PI };
    for (const [bone, phase] of Object.entries(phaseOf) as [Bone, number][]) {
      if (!bones.has(bone)) continue;
      const scale = bone.startsWith("arm") ? 0.6 : 1;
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
  return clips;
}

const material = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });

/** A rigged, animated pet: one skinned mesh, bones named after the body parts, and Idle/Walk/Run clips. */
function buildRigged(spec: PetSpec): { scene: THREE.Group; animations: THREE.AnimationClip[] } {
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

export const buildVoxelPet = (id: string) => buildRigged(specFor(id));

/** URL scheme the GLTF loader understands for in-house pets (pets load through loadGltfAsset in several places). */
export const VOXEL_PET_URL_PREFIX = "voxel-pet:";
