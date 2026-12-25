import type { ArtModelDef } from "../artModelTypes.js";
import { BED_MODELS } from "./loungeBeds.js";
import { CHAIR_MODELS } from "./loungeChairs.js";
import { KEEPSAKE_MODELS } from "./loungeKeepsakes.js";
import { LAMP_MODELS } from "./loungeLamps.js";
import { RUG_MODELS } from "./loungeRugs.js";
import { SHELF_MODELS } from "./loungeShelves.js";
import { SOFA_MODELS } from "./loungeSofas.js";
import { TABLE_MODELS } from "./loungeTables.js";
import { WARMTH_MODELS } from "./loungeWarmth.js";

// Everything for a comfortable break: seats, tables, shelves, lamps, rugs, beds and small keepsakes.

export const LOUNGE_MODELS: readonly ArtModelDef[] = [
  ...SOFA_MODELS,
  ...CHAIR_MODELS,
  ...TABLE_MODELS,
  ...SHELF_MODELS,
  ...WARMTH_MODELS,
  ...LAMP_MODELS,
  ...RUG_MODELS,
  ...BED_MODELS,
  ...KEEPSAKE_MODELS,
];
