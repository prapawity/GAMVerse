import { member, SKIN, type CastGroup, type CastMember } from "./castMember.js";

/** People who built themselves a golem out of card and paint. */
const golem = (name: string, skin: string, hat: "moss-golem" | "ember-golem" | "crystal-golem" | "sand-golem", stone: string, accent: string, back?: "leaf-cloak" | "embers"): CastMember =>
  member(name, { skin, hair: stone, hairStyle: "bald", top: stone, topStyle: "stone", trim: accent, legs: stone, shoes: stone, hat, hatColour: stone, hatTrim: accent, ...(back && { back, extra: accent }) });

export const QUARRY: CastGroup = {
  "character-aot-eren": member("Flint · Miner", { skin: SKIN.honey, hair: "#33222f", hairStyle: "short", face: "stubble", hat: "miner", hatColour: "#f2a81f", hatTrim: "#7a3a2a", top: "#3a62ae", topStyle: "jumpsuit", trim: "#f2a81f", legs: "#3a62ae", shoes: "#5a3424" }),
  "character-aot-mikasa": member("Topaz · Gem cutter", { skin: SKIN.fair, hair: "#8a2f7a", hairStyle: "buns", hat: "goggles", hatColour: "#6b3c24", hatTrim: "#f2c14e", top: "#e08a1f", topStyle: "vest", trim: "#fbf0d8", legs: "#2f5f6b", shoes: "#6b3c24", neck: "necklace", extra: "#22b8c4" }),
  "character-aot-armin": member("Cole · Tunnel digger", { skin: SKIN.deep, hair: "#2a2030", hairStyle: "curly", hat: "knotted-band", hatColour: "#d8392f", hatTrim: "#fbf3e2", top: "#ea7420", topStyle: "overalls", trim: "#fbecd0", legs: "#ea7420", shoes: "#4a2f24" }),
  "character-aot-levi": member("Sandy · Potter", { skin: SKIN.tan, hair: "#e0b061", hairStyle: "topknot", top: "#2f7f8c", topStyle: "apron", trim: "#c9673a", legs: "#5a3a34", shoes: "#8a5226", extra: "#c9673a" }),
  "character-aot-erwin": member("Grit · Stonemason", { skin: SKIN.peach, hair: "#8f8a9c", hairStyle: "short", face: "walrus", hat: "newsboy", hatColour: "#46618f", hatTrim: "#f2c14e", top: "#a8442c", topStyle: "vest", trim: "#fbecd0", legs: "#4a4260", shoes: "#5a3424" }),
  "character-aot-hange": member("Cairn · Map maker", { skin: SKIN.brown, hair: "#efe6d8", hairStyle: "short", face: "goatee", hat: "explorer", hatColour: "#dcb878", hatTrim: "#7a3a2a", top: "#c98f42", topStyle: "shirt", trim: "#7a3a2a", legs: "#6b5230", bottom: "shorts", shoes: "#5a3424", back: "satchel", extra: "#a5562c" }),
  "character-aot-attack-titan": golem("Mossback · Moss golem", SKIN.honey, "moss-golem", "#7f8a86", "#56a03a", "leaf-cloak"),
  "character-aot-colossal-titan": golem("Cinder · Ember golem", SKIN.amber, "ember-golem", "#584560", "#ff8a24", "embers"),
  "character-aot-armored-titan": golem("Geode · Crystal golem", SKIN.fair, "crystal-golem", "#50689c", "#c060f2"),
  "character-aot-female-titan": golem("Dune · Sand golem", SKIN.brown, "sand-golem", "#dba552", "#128f95"),
};
