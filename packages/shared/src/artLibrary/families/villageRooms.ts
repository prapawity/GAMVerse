import type { ArtModelDef } from "../artModelTypes.js";
import { VILLAGE_RESTROOM_MODELS } from "./villageRestroom.js";
import { VILLAGE_SIGN_MODELS } from "./villageRoomSigns.js";
import { VILLAGE_TABLE_MODELS } from "./villageTables.js";

/** Things made for the shared rooms of the office village. Each file beside this one holds one group. */
export const VILLAGE_ROOM_MODELS: readonly ArtModelDef[] = [...VILLAGE_RESTROOM_MODELS, ...VILLAGE_SIGN_MODELS, ...VILLAGE_TABLE_MODELS];
