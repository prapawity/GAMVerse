import { member, SKIN, type CastGroup } from "./castMember.js";
import { FOREST } from "./forest.js";
import { HARBOUR } from "./harbour.js";
import { LANTERNS } from "./lanterns.js";
import { MOUNTAIN } from "./mountain.js";
import { QUARRY } from "./quarry.js";
import { STARS } from "./stars.js";
import { TOWN } from "./town.js";
import { WINTER } from "./winter.js";

const LONERS: CastGroup = {
  "character-hero-yami": member("Yami · Shade Reaper", {
    skin: SKIN.peach, hair: "#2a2036", hairStyle: "spiky", hat: "hood", hatColour: "#8c2440", hatTrim: "#f2c14e", top: "#33264a", topStyle: "robe", trim: "#f2c14e",
    legs: "#33264a", shoes: "#2a2036", back: "cape", extra: "#a82f4c",
  }),
  "character-hero-gou": member("Gou · Iron Fist", {
    skin: SKIN.brown, hair: "#ec7424", hairStyle: "spiky", top: "#c7392f", topStyle: "sport", trim: "#f2c14e", legs: "#33344f", shoes: "#fbf7ee",
  }),
};

/**
 * GAMVerse's own cast. The saved ids are older than these people and cannot change; names and looks belong to the project.
 */
export const CAST: CastGroup = { ...HARBOUR, ...MOUNTAIN, ...LANTERNS, ...WINTER, ...FOREST, ...TOWN, ...QUARRY, ...STARS, ...LONERS };
export const CAST_GUILDS = [
  ["Harbour", HARBOUR], ["Mountain post", MOUNTAIN], ["Night market", LANTERNS], ["Winter court", WINTER], ["Forest", FOREST], ["Town", TOWN], ["Quarry", QUARRY], ["Sky and stars", STARS],
] as const satisfies readonly (readonly [string, CastGroup])[];
