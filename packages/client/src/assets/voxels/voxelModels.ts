import * as THREE from "three";
import manifest from "./voxels.generated.json";
import { buildVoxelMesh, carveVoxels, VOXELS_PER_M } from "./voxelCarve";
import type { RgbaImage } from "../pixelSprites/pixelSpriteCleanup";

/** Built by scripts/pixel-sprites/buildVoxels.ts. */
export type VoxelEntry = { id: string; nx: number; ny: number; nz: number; base: string; back?: boolean };
const ENTRIES = manifest as Record<string, VoxelEntry>;
export const voxelEntry = (asset: string): VoxelEntry | undefined => ENTRIES[asset];

async function loadView(url: string): Promise<RgbaImage> {
  const image = new Image();
  image.src = url;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return { width: data.width, height: data.height, data: data.data };
}

/** sRGB transfer to linear. (three's own helper is not exported at runtime.) */
const srgbToLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

let material: THREE.MeshStandardMaterial | null = null;
const geometries = new Map<string, Promise<THREE.BufferGeometry>>();

/** Carve once per model; every prop using it shares the geometry and material. */
function voxelGeometry(entry: VoxelEntry): Promise<THREE.BufferGeometry> {
  let pending = geometries.get(entry.id);
  if (pending) return pending;
  pending = Promise.all(["front", "side", "top", ...(entry.back ? ["back"] : [])].map(view => loadView(`${entry.base}/${view}.png`))).then(([front, side, top, back]) => {
    const views = { front: front!, side: side!, top: top!, ...(back ? { back } : {}) };
    const dims = { nx: entry.nx, ny: entry.ny, nz: entry.nz };
    const mesh = buildVoxelMesh(views, dims, carveVoxels(views, dims), 1 / VOXELS_PER_M);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(mesh.positions, 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(mesh.normals, 3));
    // View pixels are sRGB; vertex colours are linear.
    const colours = mesh.colors.map(srgbToLinear);
    geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
    geometry.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
    geometry.computeBoundingSphere();
    return geometry;
  });
  geometries.set(entry.id, pending);
  return pending;
}

/** A real 3D pixel prop at real-world scale, centred, standing on y = 0. */
export async function createVoxelObject(entry: VoxelEntry): Promise<THREE.Group> {
  material ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const mesh = new THREE.Mesh(await voxelGeometry(entry), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.sharedRoomPropGeometry = true;
  mesh.userData.sharedRoomPropMaterials = true;
  const group = new THREE.Group();
  group.userData.realScale = true;
  group.add(mesh);
  return group;
}
