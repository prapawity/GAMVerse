import { inCostume, member, SKIN, type CastGroup } from "./castMember.js";

export const MOUNTAIN: CastGroup = {
  "character-hero-kaze": member("Wim · Kite flyer", {
    skin: SKIN.amber, hair: "#3b2430", hairStyle: "messy", hat: "aviator", hatColour: "#8f4f28", hatTrim: "#f2b632", top: "#8f4f28", topStyle: "coat", trim: "#fbecd0",
    legs: "#43603f", shoes: "#4a2f24", neck: "scarf", extra: "#18a0a8",
  }),
  "character-anime-sasuke": member("Edel · Goatherd", {
    skin: SKIN.fair, hair: "#9a5528", hairStyle: "braids", face: "freckles", hat: "shepherd-hat", hatColour: "#2f3f86", hatTrim: "#d8392f", top: "#c7392f",
    topStyle: "vest", trim: "#fbf3e2", legs: "#7a4a2e", bottom: "shorts", shoes: "#4a2f24", extra: "#f2c14e",
  }),
  "character-anime-sakura": member("Juniper · Herb picker", {
    skin: SKIN.tan, hair: "#4a2a20", hairStyle: "long", hat: "kerchief", hatColour: "#e0a21e", hatTrim: "#fff1cf", top: "#3a7d44", topStyle: "apron", trim: "#fbefd2",
    legs: "#7a3a2a", bottom: "skirt", shoes: "#5a3626", back: "herb-basket", extra: "#b9793a",
  }),
  "character-anime-kakashi": member("Tor · Mountaineer", {
    skin: SKIN.peach, hair: "#4f2d1d", hairStyle: "short", face: "long-beard", hat: "knit-flaps", hatColour: "#cc3a34", hatTrim: "#f2c14e", top: "#245fa8",
    topStyle: "coat", trim: "#ffb24a", legs: "#4a3a5c", shoes: "#7a4a34", back: "backpack", extra: "#ef7f24",
  }),
  "character-anime-hinata": inCostume("Alma · Sheep", SKIN.amber, "sheep", "#fbf0dc", "#5b4560", { back: "round-tail", extra: "#fffaf0", neck: "scarf", neckColour: "#8c3fa8" }),
  "character-anime-itachi": member("Lumi · Ski racer", {
    skin: SKIN.fair, hair: "#f0c75c", hairStyle: "long", hat: "flight-helmet", hatColour: "#df3f7c", hatTrim: "#ffd93f", top: "#0f9fb0", topStyle: "jumpsuit",
    trim: "#ffd93f", legs: "#0f9fb0", shoes: "#df3f7c",
  }),
  "character-anime-gaara": member("Basil · Beekeeper", {
    skin: SKIN.brown, hair: "#3a2430", hairStyle: "short", hat: "bee-veil", hatColour: "#4a2f3c", hatTrim: "#a08a72", top: "#f3d98a", topStyle: "jumpsuit",
    trim: "#e8941e", legs: "#f3d98a", shoes: "#7a4a34",
  }),
  "character-anime-minato": member("Tashi · Tea carrier", {
    skin: SKIN.amber, hair: "#2a2030", hairStyle: "short", face: "walrus", hat: "turban", hatColour: "#b32a45", hatTrim: "#f2c14e", top: "#d98a1c", topStyle: "robe",
    trim: "#b32a45", legs: "#7a3a2a", shoes: "#5a3626", back: "tea-basket", extra: "#b0703a",
  }),
  "character-anime-jiraiya": member("Greta · Weaver", {
    skin: SKIN.peach, hair: "#a5421f", hairStyle: "crown-braid", face: "round-glasses", top: "#5c3a8c", topStyle: "shawl", trim: "#eb9f2f", legs: "#5c3a8c",
    shoes: "#4a2f24",
  }),
  "character-anime-rock-lee": member("Hugo · Woodcutter", {
    skin: SKIN.honey, hair: "#6b3a20", hairStyle: "side", face: "beard", top: "#c7392f", topStyle: "plaid", trim: "#40263a", legs: "#355a96", shoes: "#8a5226",
  }),
};
