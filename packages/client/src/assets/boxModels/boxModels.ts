import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { SHIP_PROPS, VOXEL_PROPS, voxelPropBoxes } from "@gammyverse/shared";
import { shipPropBoxes, type Box } from "./shipBoxModels";
import shipPalettes from "./shipPalettes.generated.json";
import { atlasSpriteUvs, type SpriteView } from "./spriteProjection";
import { pixelSpriteEntry, type PixelSpriteEntry } from "../pixelSprites/pixelSprites";
import { legacyBoxModels } from "./legacyBoxModels";

// Hand-authored voxel-art models: each prop is a few flat-coloured boxes at real size (metres), like Crossy Road
// furniture. Carving voxels from generated views turned seats, beds and vehicles into striped staircases and loose
// specks, and painting the views on a box floated a top view over the furniture; these stay clean from any angle.
// Coordinates: x across, y up from the floor, z front (+z) to back. Seats face -z (the seat's forward direction), so a
// chair's backrest sits at +z; desks face +z where their chair stands.
type BoxModel = { assets: readonly string[]; boxes: readonly Box[] };
/** Cart ≈ 2.4 m long, hauler ≈ 2.7 m (from 4.4 m and 4.8 m authored lengths). */
const VEHICLE_CART_SCALE = 2.4 / 4.4;
const VEHICLE_HAULER_SCALE = 2.7 / 4.8;

const WOOD = "#e8d3a8", WHITE = "#f2f2f0", DARK = "#2b2f36", STEEL = "#5b6068", CYAN = "#6fe3ff", GLASS = "#5aa8e0";

const officeChair = (fabric: string, fabricDark: string): Box[] => [
  [0, 0, 0, 0.5, 0.05, 0.08, DARK], [0, 0, 0, 0.08, 0.05, 0.5, DARK],
  [0, 0.06, 0, 0.06, 0.34, 0.06, STEEL],
  [0, 0.4, -0.02, 0.5, 0.08, 0.46, fabric],
  [0, 0.48, 0.2, 0.48, 0.46, 0.08, fabric], [0, 0.5, 0.245, 0.44, 0.4, 0.02, fabricDark],
  [-0.25, 0.48, 0, 0.05, 0.04, 0.3, DARK], [0.25, 0.48, 0, 0.05, 0.04, 0.3, DARK],
  [-0.25, 0.4, 0, 0.04, 0.08, 0.04, DARK], [0.25, 0.4, 0, 0.04, 0.08, 0.04, DARK],
];

const BOX_MODELS: Record<string, BoxModel> = {
  "desk-l-shaped": {
    assets: ["external-pixel-modern-office-pixel-modern-office-desk-l-shaped-e63b68bc"],
    boxes: [
      [0, 0.72, -0.35, 1.6, 0.04, 0.7, WOOD], [-0.5, 0.72, 0.35, 0.6, 0.04, 0.7, WOOD],
      [-0.77, 0, -0.67, 0.05, 0.72, 0.05, WHITE], [0.77, 0, -0.67, 0.05, 0.72, 0.05, WHITE], [0.77, 0, -0.03, 0.05, 0.72, 0.05, WHITE],
      [-0.77, 0, 0.67, 0.05, 0.72, 0.05, WHITE], [-0.23, 0, 0.67, 0.05, 0.72, 0.05, WHITE],
      [0, 0.76, -0.55, 0.08, 0.16, 0.06, DARK], [0, 0.88, -0.56, 0.72, 0.42, 0.04, DARK], [0, 0.91, -0.535, 0.66, 0.36, 0.01, "#3b6fb5"],
      [0, 0.76, -0.2, 0.46, 0.02, 0.15, "#3a3f47"], [0.32, 0.76, -0.18, 0.06, 0.02, 0.09, "#3a3f47"],
      [0.6, 0.76, -0.3, 0.08, 0.1, 0.08, "#e05a47"],
    ],
  },
  "chair-office-orange": { assets: ["kit:chairdesk"], boxes: officeChair("#f0902f", "#c96f1d") },
  "desk-chair-cozy": { assets: ["external-cozy-home-interiors-cozy-home-interiors-desk-chair-03b83468"], boxes: officeChair("#9aa3ad", "#7a838d") },
  "chair-wood": {
    assets: ["kit:chair"],
    boxes: [
      [-0.19, 0, -0.21, 0.05, 0.45, 0.05, "#a8692e"], [0.19, 0, -0.21, 0.05, 0.45, 0.05, "#a8692e"],
      [-0.19, 0, 0.21, 0.05, 0.45, 0.05, "#a8692e"], [0.19, 0, 0.21, 0.05, 0.45, 0.05, "#a8692e"],
      [0, 0.45, 0, 0.46, 0.05, 0.5, "#c98a3f"], [0, 0.5, -0.01, 0.4, 0.04, 0.42, "#e07a3a"],
      [-0.19, 0.5, 0.22, 0.05, 0.45, 0.05, "#a8692e"], [0.19, 0.5, 0.22, 0.05, 0.45, 0.05, "#a8692e"],
      [0, 0.62, 0.22, 0.36, 0.05, 0.03, "#c98a3f"], [0, 0.76, 0.22, 0.36, 0.05, 0.03, "#c98a3f"], [0, 0.89, 0.22, 0.44, 0.06, 0.05, "#a8692e"],
    ],
  },
  "bed-single": {
    assets: ["kit:bedsingle", "external-cozy-home-interiors-cozy-home-interiors-single-bed-7cf46abc"],
    boxes: [
      [0, 0.1, 0, 1.0, 0.2, 2.0, "#d9b37a"],
      [-0.46, 0, -0.96, 0.08, 0.1, 0.08, "#b8894f"], [0.46, 0, -0.96, 0.08, 0.1, 0.08, "#b8894f"], [-0.46, 0, 0.96, 0.08, 0.1, 0.08, "#b8894f"], [0.46, 0, 0.96, 0.08, 0.1, 0.08, "#b8894f"],
      [0, 0.3, 0.02, 0.92, 0.14, 1.9, "#f4f1ea"],
      [0, 0.1, -0.97, 1.0, 0.5, 0.06, "#c99a5e"], [0, 0.1, 0.97, 1.0, 0.3, 0.06, "#c99a5e"],
      [0, 0.44, -0.72, 0.7, 0.1, 0.32, "#ffffff"],
      [0, 0.44, 0.33, 0.94, 0.05, 1.2, "#4a7fd0"], [0, 0.44, -0.22, 0.94, 0.07, 0.12, "#7aa3e6"],
    ],
  },
  "sofa-three": {
    assets: ["external-cozy-home-interiors-cozy-home-interiors-sofa-three-seat-8d2d33f9", "kit:loungesofa"],
    boxes: [
      [0, 0.06, 0, 2.1, 0.32, 0.9, "#3f9e94"],
      [-0.64, 0.38, -0.08, 0.6, 0.12, 0.62, "#4fb3a8"], [0, 0.38, -0.08, 0.6, 0.12, 0.62, "#4fb3a8"], [0.64, 0.38, -0.08, 0.6, 0.12, 0.62, "#4fb3a8"],
      [0, 0.38, 0.33, 1.78, 0.44, 0.24, "#3f9e94"],
      [-0.64, 0.46, 0.18, 0.58, 0.34, 0.1, "#4fb3a8"], [0, 0.46, 0.18, 0.58, 0.34, 0.1, "#4fb3a8"], [0.64, 0.46, 0.18, 0.58, 0.34, 0.1, "#4fb3a8"],
      [-0.97, 0.06, 0, 0.16, 0.56, 0.9, "#38897f"], [0.97, 0.06, 0, 0.16, 0.56, 0.9, "#38897f"],
      [-0.95, 0, -0.38, 0.08, 0.06, 0.08, DARK], [0.95, 0, -0.38, 0.08, 0.06, 0.08, DARK], [-0.95, 0, 0.38, 0.08, 0.06, 0.08, DARK], [0.95, 0, 0.38, 0.08, 0.06, 0.08, DARK],
    ],
  },
  "table-meeting": {
    assets: ["table", "quaternius-sushi-table"],
    boxes: [
      [0, 0.71, 0, 1.8, 0.04, 0.9, WOOD], [0, 0.68, 0, 1.7, 0.03, 0.8, "#d6bd8c"],
      [-0.82, 0, -0.38, 0.06, 0.68, 0.06, WHITE], [0.82, 0, -0.38, 0.06, 0.68, 0.06, WHITE], [-0.82, 0, 0.38, 0.06, 0.68, 0.06, WHITE], [0.82, 0, 0.38, 0.06, 0.68, 0.06, WHITE],
    ],
  },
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

// The ship prop set builds its boxes from kind, size and colours; its model id is the asset id.
// Its colours come from Codex's pixel sprite (shipPalettes.generated.json), so 3D matches the 2D art. Light colours
// (lamp shades, cyan screens) stay as catalogued, because lamp pools and screen glow are keyed to them.
const SHIP_PALETTES = shipPalettes as unknown as Record<string, [string, string, string]>;
/** Ship kinds whose front is -z (seats); their sprite is projected from that side. */
const SEAT_KINDS = new Set(["chair", "armchair", "sofa", "stool", "bench", "bleacher"]);
const SHIP_SEATS = new Set(SHIP_PROPS.filter((prop) => SEAT_KINDS.has(prop.kind)).map((prop) => prop.asset));
/** The front-view sprite a ship model wears (Codex's art), if it has one. */
/** The drawn views, in rotation order: four when Codex drew every side, else the one front view. */
const spriteViews = (entry: PixelSpriteEntry) => entry.rotations?.length === 4 ? entry.rotations : [entry];
/**
 * Kinds with one flat front (cabinets, shelves, machines, signs) wear the sprite well. Seats, beds and plants are many
 * small boxes; the projected art breaks into scraps across them, so they keep the plain sprite colours instead.
 */
const SPRITE_FACE_KINDS = new Set(["cabinet", "wardrobe", "shelf", "appliance", "locker", "console", "kiosk", "screen", "rack", "sign", "frame", "tank", "crate", "podium"]);
const SHIP_SPRITE_FACED = new Set(SHIP_PROPS.filter((prop) => SPRITE_FACE_KINDS.has(prop.kind)).map((prop) => prop.asset));
const modelSprite = (id: string) => SHIP_SPRITE_FACED.has(id) ? pixelSpriteEntry(id) : undefined;
/** Whether a box model wears its pixel sprite in 3D. */
export const boxModelWearsSprite = (id: string): boolean => Boolean(modelSprite(id));
const LIGHT_COLOURS = new Set(["#fff2c4", "#fff3c4", "#6fe3ff", "#5fe3ff"]);
const shipColours = (asset: string, catalog: readonly [string, string, string]): [string, string, string] => {
  const sprite = SHIP_PALETTES[asset];
  return sprite ? [0, 1, 2].map((i) => LIGHT_COLOURS.has(catalog[i]!.toLowerCase()) ? catalog[i]! : sprite[i]!) as [string, string, string] : [...catalog];
};
// GAMVerse's own voxel props (shared/src/voxelProps): merged boxes, built the first time a model is drawn.
for (const def of VOXEL_PROPS) {
  let boxes: Box[] | undefined;
  BOX_MODELS[def.asset] = { assets: [def.asset], get boxes() { return (boxes ??= voxelPropBoxes(def)); } };
}
for (const prop of SHIP_PROPS) BOX_MODELS[prop.asset] = { assets: [prop.asset], boxes: shipPropBoxes({ ...prop, colors: shipColours(prop.asset, prop.colors) }) };
// Older assets that room templates still place, unless a hand-authored model above already covers them.
const HAND_AUTHORED = new Set(Object.values(BOX_MODELS).flatMap((model) => model.assets));
for (const [asset, boxes] of legacyBoxModels()) if (!HAND_AUTHORED.has(asset)) BOX_MODELS[`legacy:${asset}`] = { assets: [asset], boxes };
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

/** Replaces the grain UVs with the sprite views projected onto the faces they show (seats turn half round first). */
function projectSpriteUvs(geometry: THREE.BufferGeometry, views: readonly SpriteView[], frontIsNegZ: boolean) {
  const uv = atlasSpriteUvs(geometry.getAttribute("position").array, geometry.getAttribute("normal").array, views, frontIsNegZ ? 2 : 0);
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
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
  const sprite = modelSprite(id);
  if (sprite) projectSpriteUvs(geometry, spriteViews(sprite), SHIP_SEATS.has(id));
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
    float bend = 0.035 * transformed.y;
    transformed.x += sin(uVoxelTime * 1.7 + voxelPhase + transformed.y * 3.0) * bend;
    transformed.z += cos(uVoxelTime * 1.3 + voxelPhase) * bend * 0.7;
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

/** The vertex-coloured material box models share; ship models with a sprite get their own (never dispose them). */
export function boxModelMaterial(id?: string): THREE.MeshStandardMaterial {
  const sprite = id ? modelSprite(id) : undefined;
  if (sprite && typeof document !== "undefined") {
    let own = spriteMaterials.get(sprite.file);
    if (!own) { own = spriteMaterial(spriteViews(sprite)); spriteMaterials.set(sprite.file, own); }
    return own;
  }
  if (!material) {
    material = new THREE.MeshStandardMaterial({ vertexColors: true, map: pixelGrainTexture(), roughness: 0.8, flatShading: true });
    material.onBeforeCompile = animateVoxels;
    material.customProgramCacheKey = () => "box-model-voxel-anim";
  }
  return material;
}

const spriteMaterials = new Map<string, THREE.MeshStandardMaterial>();
/** Codex's views side by side in one canvas texture, matching atlasSpriteUvs; the box colour shows where it is clear. */
function spriteMaterial(views: ReadonlyArray<SpriteView & { file: string }>): THREE.MeshStandardMaterial {
  const cellW = Math.max(...views.map((v) => v.widthPx)), cellH = Math.max(...views.map((v) => v.heightPx));
  const canvas = document.createElement("canvas");
  canvas.width = cellW * views.length;
  canvas.height = cellH;
  const texture = new THREE.CanvasTexture(canvas);
  views.forEach((view, k) => {
    const image = new Image();
    image.onload = () => { canvas.getContext("2d")!.drawImage(image, k * cellW, cellH - view.heightPx); texture.needsUpdate = true; };
    image.src = view.file;
  });
  texture.magFilter = texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  const own = new THREE.MeshStandardMaterial({ vertexColors: true, map: texture, roughness: 0.85, flatShading: true });
  own.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <map_fragment>", "vec4 spriteTexel = texture2D( map, vMapUv );")
      .replace("#include <color_fragment>", "diffuseColor.rgb *= mix( vec3( vColor ), spriteTexel.rgb, step( 0.5, spriteTexel.a ) * step( 0.0, vMapUv.x ) );");
  };
  own.customProgramCacheKey = () => "box-model-sprite";
  return own;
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
