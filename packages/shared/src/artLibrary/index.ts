import { artCatalogEntry, type ArtModelDef } from "./artModelTypes.js";
import { FUN_MODELS } from "./families/fun.js";
import { GARDEN_MODELS } from "./families/garden.js";
import { HOUSES_ONE_MODELS } from "./families/housesOne.js";
import { KITCHEN_MODELS } from "./families/kitchen.js";
import { LOUNGE_MODELS } from "./families/lounge.js";
import { VILLAGE_DAILY_MODELS } from "./families/villageDaily.js";
import { VILLAGE_HOUSE_MODELS } from "./families/villageHouses.js";
import { VILLAGE_ROOM_MODELS } from "./families/villageRooms.js";
import { WALL_MODELS } from "./families/walls.js";
import { WORK_MODELS } from "./families/work.js";

/** Every model of the object library. */
export const ART_MODELS: readonly ArtModelDef[] = [...WORK_MODELS, ...LOUNGE_MODELS, ...KITCHEN_MODELS, ...WALL_MODELS, ...GARDEN_MODELS, ...FUN_MODELS, ...VILLAGE_ROOM_MODELS, ...VILLAGE_HOUSE_MODELS, ...HOUSES_ONE_MODELS, ...VILLAGE_DAILY_MODELS];
export const ART_CATALOG = ART_MODELS.map(artCatalogEntry);
const BY_ASSET = new Map(ART_MODELS.map((def) => [def.asset, def]));
export const artModelDef = (asset: string): ArtModelDef | undefined => BY_ASSET.get(asset);
export { ART_CATEGORIES, type ArtCategory, type ArtFinish, type ArtModelDef, type LocalText } from "./artModelTypes.js";
