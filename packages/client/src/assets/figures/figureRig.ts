import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { ART_VOXELS_PER_M, gridFaces, type FigurePart, type Skeleton, type Vec3 } from "@gammyverse/shared";
import { artGeometry } from "../voxelArt/artGeometry";
import { createArtMaterial, type ArtClock } from "../voxelArt/artMaterial";
import { ArtTexture } from "../voxelArt/artTexture";

// Turns a figure made of cubes (shared figures/figure.ts) into one skinned mesh: every part follows one bone.

/** Parts shown only in some poses hang on a bone of their own: tiny while hidden (zero would break the matrices). */
export const HIDDEN_SCALE = 1e-4;
/** Closed eyes lie on the face, so while shown they stand out by a tenth of a cube. */
export const SHOWN_SCALE = 1.012;
const TEXTURE_PX = 128;
const METRE = 1 / ART_VOXELS_PER_M;

/** The clock of glowing and blinking parts of every figure. */
const clock: ArtClock = { value: 0 };
export function setFigureClock(seconds: number): void { clock.value = seconds; }

export function buildFigureRig<Joint extends string>(skeleton: Skeleton<Joint>, parts: readonly FigurePart<Joint>[], name: string, hiddenJoints: readonly Joint[] = []): THREE.Group {
  const scene = new THREE.Group(), bones = new Map<string, THREE.Bone>(), places = new Map<string, Vec3>();
  const addBone = (id: string, at: Vec3, on: string | null) => {
    const bone = new THREE.Bone(), parent = on ? places.get(on)! : [0, 0, 0];
    bone.name = id;
    bone.position.set((at[0] - parent[0]!) * METRE, (at[1] - parent[1]!) * METRE, (at[2] - parent[2]!) * METRE);
    (on ? bones.get(on)! : scene).add(bone);
    bones.set(id, bone); places.set(id, at);
  };
  for (const [joint, { at, on }] of Object.entries(skeleton) as [Joint, { at: Vec3; on: Joint | null }][]) addBone(joint, at, on);
  for (const part of parts) if (part.only && !bones.has(part.only)) addBone(part.only, [part.corner[0] + part.grid.nx / 2, part.corner[1] + part.grid.ny / 2, part.corner[2] + part.grid.nz / 2], part.joint);

  const texture = new ArtTexture(TEXTURE_PX, 1), order = [...bones.keys()];
  const geometry = mergeGeometries(parts.map((part) => partGeometry(part, texture, order.indexOf(part.only ?? part.joint))));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  const mesh = new THREE.SkinnedMesh(geometry, createArtMaterial(texture, clock));
  mesh.name = name;
  mesh.castShadow = true;
  scene.add(mesh);
  scene.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton([...bones.values()]));
  // Bound at full size, then hidden until a pose shows them.
  for (const id of [...hiddenJoints, ...parts.flatMap((part) => part.only ?? [])]) bones.get(id)!.scale.setScalar(HIDDEN_SCALE);
  return scene;
}

function partGeometry({ grid, corner }: FigurePart, texture: ArtTexture, bone: number): THREE.BufferGeometry {
  const geometry = artGeometry(gridFaces(grid, { underside: true }), texture);
  // Faces are measured from the middle of their grid.
  geometry.translate((corner[0] + grid.nx / 2) * METRE, corner[1] * METRE, (corner[2] + grid.nz / 2) * METRE);
  const count = geometry.getAttribute("position").count, index = new Uint8Array(count * 4), weight = new Uint8Array(count * 4);
  for (let i = 0; i < count; i += 1) { index[i * 4] = bone; weight[i * 4] = 255; }
  geometry.setAttribute("skinIndex", new THREE.BufferAttribute(index, 4));
  geometry.setAttribute("skinWeight", new THREE.BufferAttribute(weight, 4, true));
  return geometry;
}
