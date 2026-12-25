import { inCostume, member, SKIN, type CastGroup } from "./castMember.js";

export const WINTER: CastGroup = {
  "character-hero-ren": member("Rowan · Snow plough driver", {
    skin: SKIN.amber, hair: "#3b2430", hairStyle: "short", hat: "fur-hood", hatColour: "#cc3430", hatTrim: "#fbecd0", top: "#cc3430", topStyle: "coat", trim: "#fbecd0",
    legs: "#2c3f70", shoes: "#7a4a34",
  }),
  "character-anime-rukia": member("Elke · Ice skater", {
    skin: SKIN.fair, hair: "#f0c75c", hairStyle: "side-braid", ribbon: "#ee4f80", face: "freckles", hat: "ear-muffs", hatColour: "#ee4f80", hatTrim: "#b32a5c",
    top: "#1d95c4", topStyle: "dress", trim: "#fbf3e2", legs: "#1d95c4", shoes: "#fbf3e2",
  }),
  "character-anime-byakuya": member("Boris · Sleigh driver", {
    skin: SKIN.peach, hair: "#c9682a", hairStyle: "short", face: "walrus", hat: "ushanka", hatColour: "#6b3c24", hatTrim: "#dcb47a", top: "#28694a", topStyle: "coat",
    trim: "#dcb47a", legs: "#5a3a34", shoes: "#3a2a30",
  }),
  "character-anime-renji": inCostume("Pingo · Penguin", SKIN.brown, "penguin", "#27356b", "#f7982a", {
    trim: "#fff8ec", shoes: "#f7982a", back: "flippers", extra: "#27356b", neck: "scarf", neckColour: "#d8392f",
  }),
  "character-anime-toshiro": member("Nutmeg · Gingerbread baker", {
    skin: SKIN.deep, hair: "#2a1d2e", hairStyle: "curly", hat: "icing-cap", hatColour: "#fff6e4", hatTrim: "#d8392f", top: "#2c7f5c", topStyle: "apron", trim: "#fff3dc",
    legs: "#8a4424", bottom: "skirt", shoes: "#d8392f",
  }),
  "character-anime-kenpachi": member("Isolde · Frost queen", {
    skin: SKIN.deep, hair: "#2a2340", hairStyle: "wavy", hat: "ice-crown", hatColour: "#86dcf5", hatTrim: "#f7cf4a", top: "#3550bd", topStyle: "robe", trim: "#c4ebff",
    legs: "#3550bd", shoes: "#c4ebff", back: "cape", extra: "#86dcf5",
  }),
  "character-anime-uryu": member("Klaus · Toy maker", {
    skin: SKIN.peach, hair: "#f4eee4", hairStyle: "side", face: "long-beard", hat: "beret", hatColour: "#d8392f", top: "#2c7546", topStyle: "overalls", trim: "#d8392f",
    legs: "#2c7546", shoes: "#5a3626",
  }),
  "character-anime-orihime": inCostume("Polly · Polar bear", SKIN.honey, "bear", "#f1f1ea", "#8fb2ec", { back: "round-tail", extra: "#fffdf4", neck: "scarf", neckColour: "#1f86b8" }),
  "character-anime-aizen": member("Carol · Choir singer", {
    skin: SKIN.honey, hair: "#7a3a22", hairStyle: "ringlets", hat: "beret", hatColour: "#b32a45", top: "#e3a11f", topStyle: "sweater", trim: "#fbf3e2", legs: "#5c2f63",
    bottom: "skirt", shoes: "#4a2f24", neck: "scarf", extra: "#b32a45",
  }),
  "character-anime-yoruichi": member("Wick · Candle maker", {
    skin: SKIN.fair, hair: "#c99a4e", hairStyle: "messy", face: "stubble", hat: "candle-hat", hatColour: "#fbf0d8", hatTrim: "#c98a22", top: "#7b3f86", topStyle: "apron",
    trim: "#fbf0d8", legs: "#4a3a5c", shoes: "#7a4a34",
  }),
};
