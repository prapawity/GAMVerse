import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { SHIP_PROPS } from "@gammyverse/shared";
import { shipPropBoxes, type Box } from "./shipBoxModels";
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
for (const prop of SHIP_PROPS) BOX_MODELS[prop.asset] = { assets: [prop.asset], boxes: shipPropBoxes(prop) };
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

/** Shared merged geometry of a box model (cached; never dispose it). */
export function boxModelGeometry(id: string): THREE.BufferGeometry {
  let geometry = geometries.get(id);
  if (geometry) return geometry;
  const color = new THREE.Color();
  const parts = BOX_MODELS[id]!.boxes.map(([x, y, z, w, h, d, hex]) => {
    const part = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    part.translate(x, y + h / 2, z);
    color.set(hex);
    const colors = new Float32Array(part.getAttribute("position").count * 3);
    for (let index = 0; index < colors.length; index += 3) colors.set([color.r, color.g, color.b], index);
    part.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    part.deleteAttribute("uv");
    return part;
  });
  geometry = mergeGeometries(parts)!;
  parts.forEach((part) => part.dispose());
  geometries.set(id, geometry);
  return geometry;
}

/** The one vertex-coloured material every box model shares (never dispose it). */
export function boxModelMaterial(): THREE.MeshStandardMaterial {
  material ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, flatShading: true });
  return material;
}

/** One mesh at real size standing on y = 0; geometry and material are shared, so callers must not dispose them. */
export function createBoxModelObject(id: string): THREE.Group {
  const mesh = new THREE.Mesh(boxModelGeometry(id), boxModelMaterial());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.sharedRoomPropGeometry = true;
  mesh.userData.sharedRoomPropMaterials = true;
  const group = new THREE.Group();
  group.userData.realScale = true;
  group.add(mesh);
  return group;
}
