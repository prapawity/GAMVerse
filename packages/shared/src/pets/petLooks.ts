import { GUILD_COMPANIONS } from "./looks/guildCompanions.js";
import { ANIMALS } from "./looks/animals.js";
import { BIRDS } from "./looks/birds.js";
import { BUGS } from "./looks/bugs.js";
import { DINOS } from "./looks/dinos.js";
import { FARM } from "./looks/farm.js";
import { MONSTERS } from "./looks/monsters.js";
import { WATER } from "./looks/water.js";
import type { PetLook } from "./petLook.js";

const LOOKS: ReadonlyMap<string, PetLook> = new Map(Object.entries({ ...GUILD_COMPANIONS, ...ANIMALS, ...FARM, ...BIRDS, ...WATER, ...BUGS, ...DINOS, ...MONSTERS }));
export const PET_IDS: readonly string[] = [...LOOKS.keys()];
/** How a pet looks. An id that no longer exists gives the dog, so that nobody walks alone. */
export const petLook = (id: string): PetLook => LOOKS.get(id) ?? LOOKS.get("animal-dog")!;
