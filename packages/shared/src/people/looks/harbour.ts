import { inCostume, member, SKIN, type CastGroup } from "./castMember.js";

export const HARBOUR: CastGroup = {
  "character-hero-rocco": member("Bram · Lighthouse keeper", {
    skin: SKIN.tan, hair: "#efe6d8", hairStyle: "short", face: "long-beard", hat: "rain-hat", hatColour: "#f0b01f", top: "#f0b01f", topStyle: "coat", trim: "#27406f",
    legs: "#27406f", shoes: "#a83a2c",
  }),
  "character-anime-zoro": member("Marlow · Fishmonger", {
    skin: SKIN.peach, hair: "#a34a22", hairStyle: "side", face: "walrus", hat: "cap", hatColour: "#f4ead6", hatTrim: "#2f74b5", top: "#2f74b5", topStyle: "apron",
    trim: "#f4ead6", legs: "#6b4430", shoes: "#2c3f63",
  }),
  "character-anime-nami": member("Coral · Diver", {
    skin: SKIN.brown, hair: "#2a2030", hairStyle: "braids", hat: "goggles", hatColour: "#128f88", hatTrim: "#f2b632", top: "#1c6d8c", topStyle: "jumpsuit",
    trim: "#ff7f50", legs: "#1c6d8c", shoes: "#f2b632", back: "air-tank", extra: "#f2b632",
  }),
  "character-anime-sanji": member("Pip · Deckhand", {
    skin: SKIN.fair, hair: "#c9502a", hairStyle: "curly", face: "freckles", hat: "beanie", hatColour: "#168a80", hatTrim: "#f6ead2", top: "#2b4a8c", topStyle: "stripes",
    trim: "#f6ead2", legs: "#e8dcc0", bottom: "shorts", shoes: "#7a4a34",
  }),
  "character-anime-robin": member("Isla · Shell collector", {
    skin: SKIN.honey, hair: "#d9952f", hairStyle: "ringlets", hat: "sunhat", hatColour: "#f8e7bd", hatTrim: "#168a80", top: "#ee6a52", topStyle: "dress", trim: "#fff1d6",
    legs: "#ee6a52", shoes: "#168a80", neck: "necklace", extra: "#ffb3c0",
  }),
  "character-anime-usopp": member("Captain Odell", {
    skin: SKIN.deep, hair: "#efe9e0", hairStyle: "buzz", face: "goatee", hat: "captain", hatColour: "#22336b", hatTrim: "#fbf7ee", top: "#22336b", topStyle: "uniform",
    trim: "#f2c14e", legs: "#f3ead8", shoes: "#3a3346",
  }),
  "character-anime-chopper": inCostume("Tilly · Crab", SKIN.peach, "crab", "#de432c", "#ffc79a"),
  "character-anime-franky": member("Finn · Net mender", {
    skin: SKIN.honey, hair: "#d06a24", hairStyle: "bald", face: "beard", hat: "beanie", hatColour: "#e8932a", hatTrim: "#f6ead2", top: "#25734f", topStyle: "sweater",
    trim: "#f6ead2", legs: "#7a4a2e", shoes: "#3a3346",
  }),
  "character-anime-brook": member("Nori · Harbour pilot", {
    skin: SKIN.fair, hair: "#5a2f3a", hairStyle: "bob", hat: "visor", hatColour: "#1f6fb0", hatTrim: "#ffd93f", top: "#f07a24", topStyle: "life-vest", trim: "#fff3dc",
    legs: "#2f4a86", shoes: "#3a3346",
  }),
  "character-anime-jinbe": member("Marina · Lagoon singer", {
    skin: SKIN.brown, hair: "#149c92", hairStyle: "wavy", hat: "shell-crown", hatColour: "#ff94a8", hatTrim: "#f2c14e", top: "#7348b8", topStyle: "scales",
    trim: "#b48cf0", legs: "#7348b8", shoes: "#f2c14e", neck: "necklace", extra: "#ff94a8",
  }),
};
