import * as THREE from "three";
import manifest from "./voxels.generated.json";
import { VOXELS_PER_M } from "./voxelCarve";

/** Built by scripts/pixel-sprites/buildVoxels.ts. */
export type VoxelEntry = { id: string; nx: number; ny: number; nz: number; base: string; back?: boolean };
const ENTRIES = manifest as Record<string, VoxelEntry>;
export const voxelEntry = (asset: string): VoxelEntry | undefined => ENTRIES[asset];

const textureLoader = new THREE.TextureLoader();
const viewMaterials = new Map<string, THREE.MeshStandardMaterial>();
const hiddenFace = new THREE.MeshBasicMaterial({ visible: false });

function viewMaterial(url: string, mirrored: boolean): THREE.MeshStandardMaterial {
  const key = `${url}|${mirrored}`;
  let material = viewMaterials.get(key);
  if (!material) {
    const texture = textureLoader.load(url);
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.generateMipmaps = false;
    texture.colorSpace = THREE.SRGBColorSpace;
    if (mirrored) { texture.wrapS = THREE.RepeatWrapping; texture.repeat.x = -1; }
    material = new THREE.MeshStandardMaterial({ map: texture, alphaTest: 0.5, roughness: 0.85, side: THREE.DoubleSide });
    viewMaterials.set(key, material);
  }
  return material;
}

/**
 * A 3D pixel prop at real-world scale, centred and standing on y = 0: a box whose faces carry the generated views
 * (top on top, front/back/sides on the sides), cut to each view's silhouette. Carving voxels from the views turned
 * curved shapes (capsule roofs, sofa backs) into striped staircases; the painted faces keep the art as drawn.
 */
export async function createVoxelObject(entry: VoxelEntry): Promise<THREE.Group> {
  const widthM = entry.nx / VOXELS_PER_M, heightM = entry.ny / VOXELS_PER_M, depthM = entry.nz / VOXELS_PER_M;
  const view = (name: string, mirrored = false) => viewMaterial(`${entry.base}/${name}.png`, mirrored);
  // BoxGeometry faces: +x, -x, +y, -y, +z, -z. The side view looks from +x with the front (+z) on its left, so the
  // -x face shows it mirrored; the back view looks from -z with the object's right (+x) on its left.
  const materials = [view("side"), view("side", true), view("top"), hiddenFace, view("front"), entry.back ? view("back") : view("front", true)];
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(widthM, heightM, depthM), materials);
  mesh.position.y = heightM / 2;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.sharedRoomPropMaterials = true;
  const group = new THREE.Group();
  group.userData.realScale = true;
  group.add(mesh);
  return group;
}
