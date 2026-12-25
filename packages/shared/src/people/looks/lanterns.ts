import { inCostume, member, SKIN, type CastGroup } from "./castMember.js";

/** The people of the night market. */
export const LANTERNS: CastGroup = {
  "character-hero-sora": member("Celeste · Stargazer", {
    skin: SKIN.amber, hair: "#b8502a", hairStyle: "long", hat: "wizard", hatColour: "#2b3c94", hatTrim: "#f7cf4a", top: "#2b3c94", topStyle: "star-robe", trim: "#f7cf4a",
    legs: "#2b3c94", shoes: "#7a4a34",
  }),
  "character-anime-sukuna": member("Plum · Fortune teller", {
    skin: SKIN.tan, hair: "#2a2030", hairStyle: "wavy", hat: "kerchief", hatColour: "#7a2b92", hatTrim: "#f7cf4a", top: "#c02f54", topStyle: "shawl", trim: "#f0a92c",
    legs: "#c02f54", shoes: "#4a2f24",
  }),
  "character-anime-yuji": member("Rio · Drummer", {
    skin: SKIN.brown, hair: "#2a2030", hairStyle: "topknot", hat: "knotted-band", hatColour: "#fbf3e2", hatTrim: "#d8392f", top: "#0f8a86", topStyle: "happi",
    trim: "#fbf3e2", legs: "#23385f", shoes: "#a5673a", extra: "#d8392f",
  }),
  "character-anime-megumi": inCostume("Fern · Paper lantern", SKIN.fair, "lantern", "#ee5f2a", "#f2c14e", { trim: "#ffd36b", shoes: "#7a2532", neck: "tassel", neckColour: "#c02f45" }),
  "character-anime-nobara": inCostume("Mabel · Moon moth", SKIN.deep, "moth", "#ecd894", "#7b4aa6", { trim: "#fff6d8", back: "moth-wings", extra: "#ecd894", shoes: "#7b4aa6" }),
  "character-anime-yuta": member("Jasper · Fiddler", {
    skin: SKIN.peach, hair: "#e6dfea", hairStyle: "wild", face: "goatee", top: "#96213f", topStyle: "suit", trim: "#fbf3e2", legs: "#4a2a48", shoes: "#3a3346",
    extra: "#f7cf4a",
  }),
  "character-anime-maki": member("Opal · Magician", {
    skin: SKIN.brown, hair: "#f2d272", hairStyle: "bob", hat: "top-hat", hatColour: "#43255e", hatTrim: "#e63f74", top: "#43255e", topStyle: "suit", trim: "#fbf3e2",
    legs: "#43255e", shoes: "#2d2140", back: "cape", extra: "#e63f74",
  }),
  "character-anime-nanami": member("Bo · Noodle cook", {
    skin: SKIN.honey, hair: "#2a2030", hairStyle: "short", face: "walrus", hat: "cook-scarf", hatColour: "#fff8ea", hatTrim: "#2f4a9c", top: "#2f4a9c", topStyle: "apron",
    trim: "#d8392f", legs: "#3c4270", shoes: "#5a3626",
  }),
  "character-anime-toji": member("Cricket · Juggler", {
    skin: SKIN.fair, hair: "#c9502a", hairStyle: "messy", face: "freckles", hat: "jester", hatColour: "#d8392f", hatTrim: "#2f66c4", top: "#d8392f", topStyle: "stripes",
    trim: "#f7cf4a", legs: "#2f66c4", shoes: "#f7cf4a",
  }),
  "character-anime-mahito": inCostume("Vesper · Midnight cat", SKIN.tan, "black-cat", "#43325f", "#ff8aa2", { trim: "#6d5594", back: "cat-tail", extra: "#43325f", shoes: "#ff8aa2" }),
};
