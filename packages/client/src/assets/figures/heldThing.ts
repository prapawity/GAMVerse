import * as THREE from "three";
import { ART_VOXELS_PER_M, gridFaces, heldPart, type HandThingId } from "@gammyverse/shared";
import { artGeometry } from "../voxelArt/artGeometry";
import { createArtMaterial } from "../voxelArt/artMaterial";
import { ArtTexture } from "../voxelArt/artTexture";
import { modelShape } from "../voxelArt/modelShape";

const TEXTURE_PX = 512, METRE = 1 / ART_VOXELS_PER_M;
let paint: { texture: ArtTexture; material: THREE.Material } | undefined;
const shapes = new Map<string, THREE.BufferGeometry>();

/** The thing as a mesh for the "held" bone, whose origin is the palm. All people share one shape per thing and one material. */
export function heldThingMesh(id: HandThingId, inUse: boolean): THREE.Mesh {
  if (!paint) { const texture = new ArtTexture(TEXTURE_PX, 1); paint = { texture, material: createArtMaterial(texture) }; }
  const key = `${id}${inUse ? "!" : ""}`;
  let shape = shapes.get(key);
  if (!shape) {
    const { grid, corner: [x, y, z] } = heldPart(id, inUse);
    shapes.set(key, shape = artGeometry(modelShape(gridFaces(grid, { underside: true })), paint.texture).translate((x + grid.nx / 2) * METRE, y * METRE, (z + grid.nz / 2) * METRE));
  }
  const mesh = new THREE.Mesh(shape, paint.material);
  mesh.name = "held-thing";
  mesh.castShadow = true;
  // Tells the world not to throw shape and material away together with one person.
  mesh.userData.sharedKenneyAvatarResources = true;
  return mesh;
}
