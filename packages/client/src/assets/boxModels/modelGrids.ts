import { ART_MODELS, artModelDef, isRoomPropBed, characterLook, standingPerson, petLook, standingPet, KENNEY_BLASTER_IDS, WEAPON_PRESETS, KENNEY_CHARACTER_IDS, KENNEY_PET_IDS, VOXEL_PROPS, buildVoxelProp, gridFaces, gridFromBoxes, gridFromVoxels, type ArtGrid } from "@gammyverse/shared";
import { modelShape, type ModelShape } from "../voxelArt/modelShape";
import { fineDetailFaces } from "./fineDetailFaces";
import type { Box } from "./boxModelTypes";
import { TRANSPORTER_BOX_MODELS } from "./transporterBoxModels";
import { blasterBoxes } from "./blasterBoxModels";
import { weaponBoxes } from "./weaponBoxModels";

// Every model by its id, without Three.js: modelBuilder.worker.ts runs this file beside the game.

// Hand-authored voxel-art models: each prop is a few flat-coloured boxes at real size (metres), like Crossy Road
// furniture. Carving voxels from generated views turned seats, beds and vehicles into striped staircases and loose
// specks, and painting the views on a box floated a top view over the furniture; these stay clean from any angle.
// Coordinates: x across, y up from the floor, z front (+z) to back. Seats face -z (the seat's forward direction), so a
// chair's backrest sits at +z; desks face +z where their chair stands.
type BoxModel = { assets: readonly string[]; boxes: readonly Box[] };
/** The furniture of the catalog is sculpted in shared; everything else here is made of boxes. */
const VOXEL_MODELS = new Map(VOXEL_PROPS.map((def) => [def.asset, def]));

const BOX_MODELS: Record<string, BoxModel> = {};

// Every transporter (vehicle id) has its own model at drive size (transporterBoxModels.ts).
for (const [id, boxes] of TRANSPORTER_BOX_MODELS) BOX_MODELS[id] = { assets: [id], boxes };

// Blasters share their silhouettes with the FPS view, world models and inventory previews.
KENNEY_BLASTER_IDS.filter(id => id.startsWith("blaster-")).forEach((id, index) => { BOX_MODELS[id] = { assets: [id], boxes: blasterBoxes(index) }; });
for (const weapon of WEAPON_PRESETS) BOX_MODELS[weapon.id] = { assets: [weapon.id], boxes: weaponBoxes(weapon.id) };

/** Ready-made characters and pets, standing, for picker cards (the world draws figures/ and map2d/personSprites.ts, petSprites.ts). */
const CHARACTERS: ReadonlySet<string> = new Set(KENNEY_CHARACTER_IDS), PETS: ReadonlySet<string> = new Set(KENNEY_PET_IDS);

const MODEL_OF_ASSET = new Map([
  ...Object.entries(BOX_MODELS).flatMap(([id, model]) => model.assets.map((asset) => [asset, id] as const)),
  ...[...VOXEL_MODELS.keys(), ...ART_MODELS.map((def) => def.asset), ...CHARACTERS, ...PETS].map((asset) => [asset, asset] as const),
]);

/** The model id for a catalog asset, if it has one. */
export const boxModelFor = (asset: string): string | undefined => MODEL_OF_ASSET.get(asset);

/** The grid of an asset's model, for the 3D geometry and the 2D sprite. */
export function artGridOf(id: string): ArtGrid {
  // Seats are sculpted facing +z, while the rest of the game expects them to face -z.
  return facesAway(id) ? sculptedGrid(id).turned(2) : sculptedGrid(id);
}
/** The model with its front toward the viewer, for catalog cards. */
export function sculptedGrid(id: string): ArtGrid {
  const model = artModelDef(id);
  if (model) return model.build();
  if (CHARACTERS.has(id)) return standingPerson(characterLook(id));
  if (PETS.has(id)) return standingPet(petLook(id));
  const voxelProp = VOXEL_MODELS.get(id);
  return voxelProp ? gridFromVoxels(buildVoxelProp(voxelProp)) : gridFromBoxes(BOX_MODELS[id]!.boxes);
}
const facesAway = (id: string) => !isRoomPropBed(id) && (artModelDef(id)?.seat ?? VOXEL_MODELS.get(id)?.seat) !== undefined;

/** The model for the 3D view, before its pictures have a place in the texture. A large building takes a quarter of a second. */
export function modelShapeOf(id: string): ModelShape {
  const faces = gridFaces(artGridOf(id));
  const details = VOXEL_MODELS.get(id)?.details?.();
  if (details) faces.push(...fineDetailFaces(details));
  return modelShape(faces);
}
