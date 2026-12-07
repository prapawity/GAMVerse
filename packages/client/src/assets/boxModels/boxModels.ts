import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { characterBoxes, petBoxes } from "../voxelAvatars";
import { KENNEY_BLASTER_IDS, KENNEY_CHARACTER_IDS, KENNEY_PET_IDS, KENNEY_VEHICLE_IDS, VOXEL_PROPS, voxelPropBoxes } from "@gammyverse/shared";
import type { Box } from "./boxModelTypes";

// Hand-authored voxel-art models: each prop is a few flat-coloured boxes at real size (metres), like Crossy Road
// furniture. Carving voxels from generated views turned seats, beds and vehicles into striped staircases and loose
// specks, and painting the views on a box floated a top view over the furniture; these stay clean from any angle.
// Coordinates: x across, y up from the floor, z front (+z) to back. Seats face -z (the seat's forward direction), so a
// chair's backrest sits at +z; desks face +z where their chair stands.
type BoxModel = { assets: readonly string[]; boxes: readonly Box[] };
/** Cart ≈ 2.4 m long, hauler ≈ 2.7 m (from 4.4 m and 4.8 m authored lengths). */
const VEHICLE_CART_SCALE = 2.4 / 4.4;
const VEHICLE_HAULER_SCALE = 2.7 / 4.8;

const WHITE = "#f2f2f0", CYAN = "#6fe3ff", GLASS = "#5aa8e0";

const BOX_MODELS: Record<string, BoxModel> = {
  "hover-cart": {
    assets: ["car-sedan", "car-hatchback-sports", "car-taxi", "car-kart-oopi", "vehicle-speedster", "vehicle-racer"],
    boxes: [
      [-0.8, 0.02, -1.4, 0.4, 0.16, 0.7, "#3a414c"], [0.8, 0.02, -1.4, 0.4, 0.16, 0.7, "#3a414c"], [-0.8, 0.02, 1.4, 0.4, 0.16, 0.7, "#3a414c"], [0.8, 0.02, 1.4, 0.4, 0.16, 0.7, "#3a414c"],
      [0, 0.18, 0, 2.06, 0.06, 4.0, CYAN],
      [0, 0.24, 0, 2.0, 0.46, 3.9, WHITE], [0, 0.26, 2.05, 1.6, 0.36, 0.25, WHITE], [0, 0.26, -2.05, 1.7, 0.4, 0.2, "#e4e4df"],
      [0, 0.7, -0.15, 1.6, 0.46, 2.0, GLASS], [0, 0.7, 0.95, 1.5, 0.3, 0.22, "#8cc9f0"],
      [-0.7, 0.42, 2.18, 0.3, 0.1, 0.02, CYAN], [0.7, 0.42, 2.18, 0.3, 0.1, 0.02, CYAN],
      [-0.7, 0.42, -2.16, 0.3, 0.08, 0.02, "#ff6b6b"], [0.7, 0.42, -2.16, 0.3, 0.08, 0.02, "#ff6b6b"],
    ],
  },
  "hover-hauler": {
    assets: ["vehicle-suv", "vehicle-monster-truck", "vehicle-truck"],
    boxes: [
      [0, 0.02, 0, 2.4, 0.18, 4.6, "#3a414c"], [0, 0.2, 0, 2.54, 0.06, 4.8, CYAN],
      [0, 0.26, 1.8, 2.4, 1.1, 1.3, WHITE], [0, 0.86, 2.46, 2.0, 0.42, 0.02, GLASS], [0, 1.36, 1.8, 2.3, 0.08, 1.2, "#e4e4df"],
      [0, 0.26, -0.65, 2.6, 1.3, 3.4, WHITE],
      [-1.31, 0.45, -0.65, 0.02, 0.85, 3.1, "#e8742a"], [1.31, 0.45, -0.65, 0.02, 0.85, 3.1, "#e8742a"],
      [0, 1.56, -0.65, 2.5, 0.06, 3.3, "#e4e4df"],
      [-0.9, 0.5, 2.46, 0.3, 0.1, 0.02, CYAN], [0.9, 0.5, 2.46, 0.3, 0.1, 0.02, CYAN],
    ],
  },
};

// Vehicles are authored at real-car size (4.4–5 m); scale them to the game's drive size (VEHICLE_MODEL_LENGTH_M is
// 2.2 m) so a parked car is not twice the car being driven, nor three people long next to a 1.5 m avatar.
const scaleBoxes = (boxes: readonly Box[], k: number): Box[] => boxes.map(([x, y, z, w, h, d, c]) => [x * k, y * k, z * k, w * k, h * k, d * k, c]);
BOX_MODELS["hover-cart"]!.boxes = scaleBoxes(BOX_MODELS["hover-cart"]!.boxes, VEHICLE_CART_SCALE);
BOX_MODELS["hover-hauler"]!.boxes = scaleBoxes(BOX_MODELS["hover-hauler"]!.boxes, VEHICLE_HAULER_SCALE);

// Every vehicle id draws one of the two hover models: work vehicles and trucks get the hauler, the rest the cart.
const HAULER_VEHICLE = /truck|tractor|van|delivery|ambulance|garbage|suv/;
for (const id of KENNEY_VEHICLE_IDS) {
  const model = BOX_MODELS[HAULER_VEHICLE.test(id) ? "hover-hauler" : "hover-cart"]!;
  if (!Object.values(BOX_MODELS).some((m) => m.assets.includes(id))) model.assets = [...model.assets, id];
}

// Blasters: 18 in-house box models, ~0.5 m long, barrel along -z (forward), grip down. Each id varies body colour,
// barrel length, a scope and a drum, so the inventory cards differ.
const BLASTER_BODY = ["#e8742a", "#3f74c9", "#4aa36c", "#c25bd6", "#e04f5f", "#f2c14e"] as const;
KENNEY_BLASTER_IDS.forEach((id, i) => {
  const body = BLASTER_BODY[i % BLASTER_BODY.length]!, dark = "#2b2f36", glow = "#6fe3ff";
  const barrel = 0.16 + (i % 3) * 0.08;
  const boxes: Box[] = [
    [0, 0.1, 0, 0.09, 0.1, 0.26, body],
    [0, 0.13, -0.13 - barrel / 2, 0.05, 0.05, barrel, dark],
    [0, 0.13, -0.13 - barrel - 0.01, 0.06, 0.06, 0.02, glow],
    [0, 0, 0.07, 0.06, 0.12, 0.06, dark],
    [0, 0.06, -0.01, 0.03, 0.05, 0.04, dark],
    [0, 0.12, 0.16, 0.07, 0.07, 0.08, body],
  ];
  if (i % 2 === 0) boxes.push([0, 0.2, -0.02, 0.04, 0.04, 0.12, dark], [0, 0.205, -0.085, 0.035, 0.035, 0.01, glow]);
  if (Math.floor(i / 6) === 1) boxes.push([0, 0.03, -0.06, 0.08, 0.08, 0.08, body]);
  if (Math.floor(i / 6) === 2) boxes.push([0.055, 0.12, 0, 0.01, 0.03, 0.2, glow], [-0.055, 0.12, 0, 0.01, 0.03, 0.2, glow]);
  BOX_MODELS[id] = { assets: [id], boxes };
});

// Characters and pets as plain boxes, for picker cards and portraits (the world draws their rigged version).
for (const id of KENNEY_CHARACTER_IDS) { let boxes: Box[] | undefined; BOX_MODELS[id] = { assets: [id], get boxes() { return (boxes ??= characterBoxes(id)); } }; }
for (const id of KENNEY_PET_IDS) { let boxes: Box[] | undefined; BOX_MODELS[id] = { assets: [id], get boxes() { return (boxes ??= petBoxes(id)); } }; }

// GAMVerse's own voxel props (shared/src/voxelProps): merged boxes, built the first time a model is drawn.
for (const def of VOXEL_PROPS) {
  let boxes: Box[] | undefined;
  BOX_MODELS[def.asset] = { assets: [def.asset], get boxes() { return (boxes ??= voxelPropBoxes(def)); } };
}
const MODEL_OF_ASSET = new Map(Object.entries(BOX_MODELS).flatMap(([id, model]) => model.assets.map((asset) => [asset, id] as const)));
const geometries = new Map<string, THREE.BufferGeometry>();
let material: THREE.MeshStandardMaterial | null = null;

/** The boxes of an asset's box model (shared, do not mutate), for the 2D map's drawing of the same model. */
export const boxModelBoxes = (asset: string): readonly Box[] | undefined => {
  const id = MODEL_OF_ASSET.get(asset);
  return id ? BOX_MODELS[id]!.boxes : undefined;
};

/** The hand-authored model id for a catalog asset, if it has one. */
export const boxModelFor = (asset: string): string | undefined => MODEL_OF_ASSET.get(asset);

/** Texels per metre of the pixel grain, the same density as the pixel sprites (pxPerM 32). */
const PIXEL_GRAIN_PER_M = 16;
const PIXEL_GRAIN_SIZE_PX = 16;
/** Darkest grain texel; 1 is the plain vertex colour. */
const PIXEL_GRAIN_MIN = 0.86;

/** UVs in metres along each face, so the grain keeps one size on every box, big or small. */
function worldPixelUvs(part: THREE.BufferGeometry) {
  const position = part.getAttribute("position"), normal = part.getAttribute("normal");
  const uv = new Float32Array(position.count * 2);
  const scale = PIXEL_GRAIN_PER_M / PIXEL_GRAIN_SIZE_PX;
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const [u, v] = Math.abs(normal.getY(i)) > 0.5 ? [x, z] : Math.abs(normal.getX(i)) > 0.5 ? [z, y] : [x, y];
    uv[i * 2] = u * scale; uv[i * 2 + 1] = v * scale;
  }
  part.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}

/** A small tiling grain of slightly darker texels, nearest-filtered, so box models read as pixel art like the sprites. */
export function pixelGrainValues(size = PIXEL_GRAIN_SIZE_PX): Uint8Array {
  const data = new Uint8Array(size * size * 4);
  let seed = 7;
  for (let i = 0; i < size * size; i += 1) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const value = Math.round(255 * (PIXEL_GRAIN_MIN + (1 - PIXEL_GRAIN_MIN) * ((seed >> 8) % 4) / 3));
    data.set([value, value, value, 255], i * 4);
  }
  return data;
}

let grain: THREE.DataTexture | undefined;
function pixelGrainTexture(): THREE.DataTexture {
  if (grain) return grain;
  grain = new THREE.DataTexture(pixelGrainValues(), PIXEL_GRAIN_SIZE_PX, PIXEL_GRAIN_SIZE_PX);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.magFilter = grain.minFilter = THREE.NearestFilter;
  grain.generateMipmaps = false;
  grain.needsUpdate = true;
  return grain;
}

/** Shared merged geometry of a box model (cached; never dispose it). */
export function boxModelGeometry(id: string): THREE.BufferGeometry {
  let geometry = geometries.get(id);
  if (geometry) return geometry;
  const color = new THREE.Color();
  const parts = BOX_MODELS[id]!.boxes.map(([x, y, z, w, h, d, hex, anim = 0]) => {
    const part = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    part.translate(x, y + h / 2, z);
    color.set(hex);
    const colors = new Float32Array(part.getAttribute("position").count * 3);
    for (let index = 0; index < colors.length; index += 3) colors.set([color.r, color.g, color.b], index);
    part.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    part.setAttribute("anim", new THREE.BufferAttribute(new Float32Array(part.getAttribute("position").count).fill(anim), 1));
    worldPixelUvs(part);
    return part;
  });
  geometry = mergeGeometries(parts)!;
  parts.forEach((part) => part.dispose());
  geometries.set(id, geometry);
  return geometry;
}

/** Seconds on the voxel animation clock; WorldCanvas advances it each frame (held still for reduced motion). */
const voxelTime = { value: 0 };
export function setVoxelAnimationTime(seconds: number): void { voxelTime.value = seconds; }

/** Leaf sway, steam rising, screen glow and blinking lights, from each vertex's `anim` channel (VOXEL_ANIM). */
const VOXEL_ANIM_VERTEX = /* glsl */ `
  vAnim = anim; vSteam = 0.0;
  float voxelPhase = 0.0;
  #ifdef USE_INSTANCING
    voxelPhase = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.61;
  #endif
  if (anim > 0.5 && anim < 1.5) {
    // One slow, gentle lean for the whole canopy: no per-height phase, so blocks never shear apart.
    float bend = 0.012 * transformed.y * transformed.y / (1.0 + transformed.y);
    float gust = sin(uVoxelTime * 0.9 + voxelPhase) * 0.7 + sin(uVoxelTime * 2.3 + voxelPhase * 1.7) * 0.3;
    transformed.x += gust * bend;
    transformed.z += gust * bend * 0.4;
  }
  if (anim > 2.5 && anim < 3.5) {
    float rise = fract(uVoxelTime * 0.35 + voxelPhase + transformed.x * 3.1 + transformed.z * 2.3);
    transformed.y += rise * 0.22;
    vSteam = rise;
  }
  if (anim > 4.5 && anim < 5.5) {
    float a = uVoxelTime * 2.0 + voxelPhase;
    transformed.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * transformed.xz;
  }`;
const VOXEL_ANIM_FRAGMENT = /* glsl */ `
  if (vAnim > 1.5 && vAnim < 2.5) totalEmissiveRadiance += diffuseColor.rgb * (0.55 + 0.2 * sin(uVoxelTime * 2.0));
  if (vAnim > 3.5 && vAnim < 4.5) totalEmissiveRadiance += diffuseColor.rgb * step(0.5, fract(uVoxelTime * 0.7)) * 1.2;
  if (vAnim > 2.5 && vAnim < 3.5) { if (vSteam > 0.8) discard; totalEmissiveRadiance += vec3(0.35); }`;
function animateVoxels(shader: THREE.WebGLProgramParametersWithUniforms) {
  shader.uniforms.uVoxelTime = voxelTime;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nattribute float anim;\nuniform float uVoxelTime;\nvarying float vAnim;\nvarying float vSteam;")
    .replace("#include <begin_vertex>", `#include <begin_vertex>\n${VOXEL_ANIM_VERTEX}`);
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nuniform float uVoxelTime;\nvarying float vAnim;\nvarying float vSteam;")
    .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${VOXEL_ANIM_FRAGMENT}`);
}

/** The vertex-coloured material every box model shares (never dispose it). */
export function boxModelMaterial(_id?: string): THREE.MeshStandardMaterial {
  if (!material) {
    material = new THREE.MeshStandardMaterial({ vertexColors: true, map: pixelGrainTexture(), roughness: 0.8, flatShading: true });
    material.onBeforeCompile = animateVoxels;
    material.customProgramCacheKey = () => "box-model-voxel-anim";
  }
  return material;
}

/** One mesh at real size standing on y = 0; geometry and material are shared, so callers must not dispose them. */
export function createBoxModelObject(id: string): THREE.Group {
  const mesh = new THREE.Mesh(boxModelGeometry(id), boxModelMaterial(id));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.sharedRoomPropGeometry = true;
  mesh.userData.sharedRoomPropMaterials = true;
  const group = new THREE.Group();
  group.userData.realScale = true;
  group.add(mesh);
  return group;
}
