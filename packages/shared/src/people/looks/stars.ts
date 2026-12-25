import { inCostume, member, SKIN, type CastGroup } from "./castMember.js";

export const STARS: CastGroup = {
  "character-anime-goku": member("Comet · Astronaut", {
    skin: SKIN.brown, hair: "#2a2030", hairStyle: "buzz", hat: "astronaut", hatColour: "#fbf7ee", hatTrim: "#2272d8", top: "#fbf7ee", topStyle: "space-suit",
    trim: "#2272d8", legs: "#fbf7ee", shoes: "#5f6a8a", back: "air-tank",
  }),
  "character-anime-vegeta": member("Bolt · Robot", {
    skin: SKIN.honey, hair: "#3f8fb8", hairStyle: "bald", hat: "robot", hatColour: "#3f8fb8", hatTrim: "#ff5638", top: "#3f8fb8", topStyle: "armour", trim: "#f2b632",
    legs: "#2f6a8c", shoes: "#f2b632",
  }),
  "character-anime-gohan": member("Zib · Visitor", {
    skin: "#3fae8c", eyes: "#f7b52a", hair: "#2f8f74", hairStyle: "bald", hat: "visitor", hatColour: "#2f8f74", hatTrim: "#ffe14f", top: "#9a3fc6", topStyle: "jumpsuit",
    trim: "#ffd93f", legs: "#9a3fc6", shoes: "#ffd93f",
  }),
  "character-anime-piccolo": member("Nova · Star singer", {
    skin: SKIN.deep, hair: "#e63f86", hairStyle: "twin", hat: "star-clip", hatColour: "#ffd93f", hatTrim: "#fbf3e2", top: "#4a34a8", topStyle: "dress", trim: "#ffd93f",
    legs: "#4a34a8", shoes: "#e63f86", extra: "#ffd93f",
  }),
  "character-anime-krillin": member("Jet · Test pilot", {
    skin: SKIN.peach, hair: "#4a2f24", hairStyle: "bald", hat: "flight-helmet", hatColour: "#fbf7ee", hatTrim: "#d8392f", top: "#2c5f4a", topStyle: "jumpsuit",
    trim: "#fbf0d8", legs: "#2c5f4a", shoes: "#4a2f24", neck: "scarf", extra: "#d8392f",
  }),
  "character-anime-trunks": member("Luna · Moon keeper", {
    skin: SKIN.honey, hair: "#2b2444", hairStyle: "long", hat: "moon-crown", hatColour: "#ffeb9a", hatTrim: "#8f7ae6", top: "#4c3a9c", topStyle: "star-robe",
    trim: "#ffeb9a", legs: "#4c3a9c", shoes: "#ffeb9a",
  }),
  "character-anime-bulma": member("Quark · Inventor", {
    skin: SKIN.tan, hair: "#f4eee4", hairStyle: "wild", face: "round-glasses", top: "#fbf7ee", topStyle: "coat", trim: "#12968f", legs: "#7a3a5c", shoes: "#5a3424",
  }),
  "character-anime-frieza": member("Sol · Sun keeper", {
    skin: SKIN.deep, hair: "#2a2030", hairStyle: "buzz", hat: "sun-crown", hatColour: "#ffd02f", hatTrim: "#f07a1a", top: "#ee7a17", topStyle: "robe", trim: "#ffd02f",
    legs: "#ee7a17", shoes: "#ffd02f",
  }),
  "character-anime-android-18": member("Cosma · Rocket engineer", {
    skin: SKIN.brown, hair: "#33222f", hairStyle: "pony", ribbon: "#ffd93f", hat: "cap", hatColour: "#12a5a0", hatTrim: "#fbf3e2", top: "#ef6a1f", topStyle: "jumpsuit",
    trim: "#fbf3e2", legs: "#ef6a1f", shoes: "#3a3346",
  }),
  "character-anime-cell": inCostume("Rex · Dinosaur", SKIN.fair, "dino", "#2486b0", "#ff9a2e", { trim: "#ffdf9e", back: "dino-tail", extra: "#2486b0", shoes: "#ff9a2e" }),
};
