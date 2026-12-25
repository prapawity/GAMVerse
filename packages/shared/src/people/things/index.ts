import { bakeSprite, type ArtSprite } from "../../voxelArt/spriteBake.js";
import { FOOD_THINGS } from "./foodThings.js";
import { PARTY_THINGS } from "./partyThings.js";
import { SIGN_THINGS } from "./signThings.js";
import type { HandThingShape } from "./thing.js";
import { TOOL_THINGS } from "./toolThings.js";
import { WORK_THINGS } from "./workThings.js";

export { THING_GROUPS, type ThingGroup, type ThingName } from "./thing.js";

/** Everything people can hold, in the order of the menu. Ids are saved and sent: never rename one. */
export const HAND_THINGS = [...FOOD_THINGS, ...WORK_THINGS, ...TOOL_THINGS, ...PARTY_THINGS, ...SIGN_THINGS] as const satisfies readonly HandThingShape[];
export type HandThingId = (typeof HAND_THINGS)[number]["id"];
export type HandThing = HandThingShape & { id: HandThingId };

const BY_ID: ReadonlyMap<string, HandThing> = new Map(HAND_THINGS.map((one) => [one.id, one]));
export const isHandThingId = (value: unknown): value is HandThingId => typeof value === "string" && BY_ID.has(value);
export const handThing = (id: string): HandThing | undefined => BY_ID.get(id);
/** The thing alone, as the picture on its button, from the side by which it is known. */
export function thingSprite(id: HandThingId): ArtSprite {
  const { model, shows } = handThing(id)!, { grid } = model();
  return bakeSprite(shows === "side" ? grid.turned(1) : grid);
}
