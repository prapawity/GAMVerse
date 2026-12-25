import * as THREE from "three";
import type { AvatarBone as Bone } from "./heroAvatars";
import { petSpecOf, type PetSpec } from "./petSpecs";

// The pets that walk beside people, built from boxes in code. Every box is skinned rigidly to one bone (body, a leg, a
// wing or the tail). Pets face +Z (the world's forward); sizes are metres. People are figures/personRig.ts.

const WALK_S = 0.9, RUN_S = 0.55, IDLE_S = 2.4, CLIP_SAMPLES = 17;
const X_AXIS = new THREE.Vector3(1, 0, 0), Y_AXIS = new THREE.Vector3(0, 1, 0);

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

export const buildVoxelPet = (id: string) => buildRigged(petSpecOf(id));

/** URL scheme the GLTF loader understands for in-house pets (pets load through loadGltfAsset in several places). */
export const VOXEL_PET_URL_PREFIX = "voxel-pet:";
