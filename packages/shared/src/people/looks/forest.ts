import { inCostume, member, SKIN, type CastGroup } from "./castMember.js";

export const FOREST: CastGroup = {
  "character-anime-tanjiro": inCostume("Acorn · Squirrel", SKIN.peach, "squirrel", "#bb5a24", "#fbe3bb", { back: "bushy-tail", extra: "#bb5a24", shoes: "#7a3a20" }),
  "character-anime-nezuko": member("Bracken · Ranger", {
    skin: SKIN.brown, hair: "#2f2030", hairStyle: "pony", hat: "ranger", hatColour: "#e8c27a", hatTrim: "#2f5f33", top: "#46813a", topStyle: "shirt", trim: "#f2c14e",
    legs: "#c39a5a", bottom: "shorts", shoes: "#5a3424", extra: "#f2c14e",
  }),
  "character-anime-zenitsu": member("Truffle · Toadstool", {
    skin: SKIN.peach, hair: "#7a4a2e", hairStyle: "bob", face: "freckles", hat: "mushroom", hatColour: "#d8342f", hatTrim: "#fff3dc", top: "#f2dfb8", topStyle: "dress",
    trim: "#d8342f", legs: "#f2dfb8", shoes: "#7a4a2e",
  }),
  "character-anime-inosuke": member("Willow · Druid", {
    skin: SKIN.tan, hair: "#d9bf98", hairStyle: "flowing", hat: "leaf-crown", hatColour: "#4b9a3c", hatTrim: "#f7cf4a", top: "#7a5230", topStyle: "robe", trim: "#e3b45a",
    legs: "#7a5230", shoes: "#4a2f24", back: "leaf-cloak", extra: "#3f8a3a",
  }),
  "character-anime-rengoku": inCostume("Rusty · Fox", SKIN.tan, "fox", "#e5661f", "#fff0d8", { back: "fox-tail", extra: "#e5661f", shoes: "#4a2838" }),
  "character-anime-giyu": inCostume("Clover · Rabbit", SKIN.fair, "rabbit", "#dc5c88", "#ffc4cf", { trim: "#fff0dc", shoes: "#fff0dc", back: "round-tail", extra: "#fff8ea" }),
  "character-anime-shinobu": inCostume("Burr · Hedgehog", SKIN.honey, "hedgehog", "#7a4630", "#f5d29a", { back: "quills", extra: "#7a4630", shoes: "#4a2a24" }),
  "character-anime-mitsuri": inCostume("Dotty · Ladybird", SKIN.brown, "ladybird", "#de2f2c", "#332540", { legs: "#332540", trim: "#332540", back: "spotted-shell", extra: "#de2f2c" }),
  "character-anime-tengen": inCostume("Grizz · Bear", SKIN.amber, "bear", "#84481f", "#ecba7c", { back: "round-tail", extra: "#6a3416", neck: "scarf", neckColour: "#d8392f" }),
  "character-anime-muichiro": member("Moss · Forager", {
    skin: SKIN.peach, hair: "#b9b2ac", hairStyle: "short", face: "goatee", hat: "newsboy", hatColour: "#6d7f2e", hatTrim: "#f2c14e", top: "#b5652a", topStyle: "plaid",
    trim: "#5a2f2a", legs: "#4a5a34", shoes: "#5a3424", back: "mushroom-basket", extra: "#c08a45",
  }),
};
